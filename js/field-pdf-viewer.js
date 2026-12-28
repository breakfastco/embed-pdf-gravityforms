(function( epdfGf, undefined ) {

	// Spin up script. Initializes all the viewers after the ESM bootstrap loads.
	window.addEventListener( 'epdf_gf_pdfjs_worker_set', function(e) {
		initViewers();
		maybeObserveBlockEditor();
	});

	// If the module finished before this classic script registered its listener.
	if ( 'undefined' !== typeof pdfjsLib ) {
		initViewers();
		maybeObserveBlockEditor();
	}

	/**
	 * Gravity Forms AJAX replaces #gform_wrapper_* HTML on page changes.
	 * Re-initialize any PDF viewers in the new markup.
	 */
	if ( typeof jQuery !== 'undefined' ) {
		jQuery( document ).on( 'gform_page_loaded', function( event, formId ) {
			if ( 'undefined' === typeof pdfjsLib ) {
				return;
			}
			initViewers( formId );
		});
	}

	/**
	 * Private Members
	 *
	 * Both are keyed by viewerKey() because field IDs are only unique within a
	 * form, and a page can contain more than one form.
	 */
	var pdfDocs = {};
	var pdfLoadingTasks = {};

	/**
	 * Private Methods
	 */

	/**
	 * Initialize every PDF viewer canvas currently in the DOM.
	 *
	 * @param {string|number} [formId] Limit to canvases for one form.
	 * @returns void
	 */
	function initViewers( formId ) {
		var selector = '.epdf-container canvas.epdf';
		if ( formId ) {
			selector += '[data-form="' + formId + '"]';
		}
		document.querySelectorAll( selector ).forEach( function( el ) {
			epdfGf.loadPreview( el.dataset.field, el.dataset.form );
		});
	}

	/**
	 * The block editor inserts form previews after this script runs, and
	 * replaces them each time block settings change. No Gravity Forms events
	 * fire there, so watch the document for new viewers.
	 *
	 * @returns void
	 */
	function maybeObserveBlockEditor() {
		if ( ! epdf_gf_pdf_viewer_strings.is_block_editor ) {
			return;
		}
		// Each canvas is loaded once. Rendering also changes the document.
		var seen = new WeakSet( document.querySelectorAll( '.epdf-container canvas.epdf' ) );
		new MutationObserver( function() {
			document.querySelectorAll( '.epdf-container canvas.epdf' ).forEach( function( el ) {
				if ( seen.has( el ) ) {
					return;
				}
				seen.add( el );
				epdfGf.loadPreview( el.dataset.field, el.dataset.form );
			});
		}).observe( document.documentElement, { childList: true, subtree: true } );
	}

	/**
	 * Identifies a viewer among all forms on the page.
	 *
	 * @param {string|number} fieldId
	 * @param {string|number} formId
	 * @returns {string}
	 */
	function viewerKey( fieldId, formId ) {
		return formId + '_' + fieldId;
	}

	function canvasElement( fieldId, formId ) {
		return document.querySelector( '.epdf-container canvas.epdf#field_' + formId + '_' + fieldId + '_embed_pdf_gravityforms' );
	}

	/**
	 * If another page rendering in progress, waits until the rendering is
	 * finised. Otherwise, executes rendering immediately.
	 */
	function queueRenderPage(epdfInstance) {
		if ('true' === epdfInstance.dataset.pageRendering) {
			epdfInstance.dataset.pageNumPending = epdfInstance.dataset.pageNum;
		} else {
			renderPage(epdfInstance, Number(epdfInstance.dataset.pageNum));
		}
	}
	
	/**
	 * Get page info from document, resize canvas accordingly, and render page.
	 * @param num Page number.
	 */
	function renderPage( epdfInstance, pageNum ) {
		if ( isNaN( Number(pageNum) ) ) {
			pageNum = 1;
		}
		epdfInstance.dataset.pageRendering = true;
		// Using promise to fetch the page
		pdfDocs[viewerKey( epdfInstance.dataset.field, epdfInstance.dataset.form )].getPage(pageNum).then(function(page) {
			var viewport = page.getViewport({scale: pdfDocs[viewerKey( epdfInstance.dataset.field, epdfInstance.dataset.form )].currentScaleValue});
			epdfInstance.height = viewport.height;
			epdfInstance.width = viewport.width;

			// Render PDF page into canvas context (pdf.js v4+ requires canvas).
			var renderContext = {
				canvasContext: epdfInstance.getContext('2d'),
				canvas: epdfInstance,
				viewport: viewport
			};
			var renderTask = page.render(renderContext);

			// Wait for rendering to finish
			renderTask.promise.then(function() {
				epdfInstance.dataset.pageRendering = false;
				if (epdfInstance.dataset.pageNumPending !== '') {
					// New page rendering is pending
					renderPage(epdfInstance, Number(epdfInstance.dataset.pageNumPending));
					epdfInstance.dataset.pageNumPending = '';
				}

				// Set the canvas width once or else zoom in and out break
				epdfInstance.style.width = '100%';
				epdfInstance.style.width = epdfInstance.width + 'px';

				// Dispatch an event after a page render.
				const event = new CustomEvent( 'epdf_gf_render_page', {
					detail: {
						page: epdfInstance.dataset.pageNum,
						scale: pdfDocs[viewerKey( epdfInstance.dataset.field, epdfInstance.dataset.form )].currentScaleValue,
					},
				});
				window.dispatchEvent(event);
			});
		});

		// Update page counters
		document.getElementById( epdfInstance.id + '_page_num').textContent = pageNum;
	}

	function scaleDeltaDefault() {
		return 1.1;
	}

	function scaleMax() {
		return 10.0;
	}

	function scaleMin() {
		return 0.25;
	}

	function togglePrevNextButtons( epdfInstance ) {
		document.getElementById( epdfInstance.id + '_prev').disabled = ( 1 == epdfInstance.dataset.pageNum );
		document.getElementById( epdfInstance.id + '_next').disabled = ( epdfInstance.dataset.pageNum == pdfDocs[viewerKey( epdfInstance.dataset.field, epdfInstance.dataset.form )].numPages );
	}

	/**
	 * Adds or removes the event listeners from the paging and zoom buttons.
	 *
	 * @param {string} canvasId The viewer canvas id.
	 * @param {bool} active Whether the event listeners are added.
	 * @returns void
	 */
	function toggleControlEventListeners( canvasId, active ) {
		const controls = {
			'prev': 'onPrevPage',
			'next': 'onNextPage',
			'zoom_in': 'onZoomIn',
			'zoom_out': 'onZoomOut'
		};
		Object.keys(controls).forEach(function(key, index){
			var el = document.getElementById( canvasId + '_' + key);
			if ( el ) {
				if ( active ) {
					el.addEventListener('click', epdfGf[controls[key]]);
				} else {
					el.removeEventListener('click', epdfGf[controls[key]]);
				}
			}
		});
	}

	/**
	 * Public Methods
	 */

	epdfGf.unloadPreview = function( fieldId, formId ) {
		var epdfInstance = canvasElement( fieldId, formId );
		if ( null == epdfInstance ) {
			return;
		}
		var key = viewerKey( fieldId, formId );
		var vctx = epdfInstance.getContext('2d');
		// Clear the canvas so we don't layer them.
		vctx.clearRect(0, 0, epdfInstance.width, epdfInstance.height);
		// Destroy the loading task/document so it can't be rendered again.
		if ( pdfLoadingTasks[key] ) {
			pdfLoadingTasks[key].destroy();
			pdfLoadingTasks[key] = null;
		}
		pdfDocs[key] = null;
		// Disable the paging and zoom controls.
		toggleControlEventListeners( epdfInstance.id, false );
	}

	/**
	 * Initializes a viewer canvas with the field's document and scale setting.
	 * 
	 * @param {string} fieldId
	 * @param {string} formId
	 * @returns void
	 */
	epdfGf.loadPreview = function( fieldId, formId ) {
		var epdfInstance = canvasElement( fieldId, formId );
		var key = viewerKey( fieldId, formId );
		var fieldElementId = 'field_' + formId + '_' + fieldId;
		if ( null == epdfInstance ) {
			// Something is wrong, spin up data for this this preview is missing.
			if ( epdf_gf_pdf_viewer_strings.script_debug ) {
				console.error( '[Embed PDF for Gravity Forms] loadPreview( ' + fieldId + ' ) failed, spin up data missing' );
			}
			return;
		}

		var urlEl = document.getElementById( 'input_' + formId + '_' + fieldId );
		if ( null === urlEl || '' === urlEl.value ) {
			// The URL input is missing, or there is no PDF to load.
			if ( epdf_gf_pdf_viewer_strings.script_debug ) {
				console.error( '[Embed PDF for Gravity Forms] loadPreview( ' + fieldId + ' ) failed, no PDF URL' );
			}
			return;
		}

		// Enable the paging and zoom controls.
		toggleControlEventListeners( epdfInstance.id, true );

		/**
		 * Asynchronously downloads PDF.
		 */
		if ( pdfLoadingTasks[key] ) {
			pdfLoadingTasks[key].destroy();
		}
		var loadingTask = pdfjsLib.getDocument({ url: urlEl.value, verbosity: 0 });
		pdfLoadingTasks[key] = loadingTask;
		loadingTask.promise.then(function(pdfDoc_) {
			if ( pdfLoadingTasks[key] !== loadingTask ) {
				// A newer load replaced this one.
				return;
			}
			pdfDocs[key] = pdfDoc_;
			document.getElementById( epdfInstance.id + '_page_count').textContent = pdfDocs[key].numPages;
			pdfDocs[key].currentScaleValue = epdfInstance.dataset.initialScale;

			// Blow up the canvas to 100% width before rendering
			epdfInstance.style.width = '100%';

			// Initial/first page rendering
			renderPage(epdfInstance, Number(epdfInstance.dataset.pageNum));

			// Disable the Previous or Next buttons depending on page count.
			togglePrevNextButtons(epdfInstance);
		}).catch(function(error){
			if ( pdfLoadingTasks[key] !== loadingTask ) {
				// A newer load replaced this one, this is not a failure.
				return;
			}
			if ( epdf_gf_pdf_viewer_strings.script_debug ) {
				console.error( '[Embed PDF for Gravity Forms] Preview failed.' );
				console.error( error );
			}
			// Display an error on the front-end.
			const el = document.querySelector('#' + fieldElementId + ' .ginput_container_pdf_viewer');
			if ( el && error.message ) {
				const { __ } = wp.i18n;
				var msg = '<p><b>' + __( 'PDF Viewer Error:', 'embed-pdf-gravityforms' ) + '</b> ' + error.message;
				if ( epdf_gf_pdfjs_strings.is_user_logged_in ) {
					msg += ' <a href="https://breakfastco.xyz/embed-pdf-gravityforms/#troubleshooting">' + __( 'Troubleshooting →', 'embed-pdf-gravityforms' ) + '</a>';
				}
				msg += '</p>';
				// Don't rewrite innerHTML, that replaces the canvas with a new one.
				el.insertAdjacentHTML( 'beforeend', msg );
			}
			// Hide the broken controls.
			const controlEls = document.querySelectorAll( '#' + fieldElementId + ' .epdf-controls-container, #' + fieldElementId + ' .epdf-container' ).forEach( function( el ) { el.style.display ='none'; });
		});
	}

	/**
	 * Handler for the Previous Page button.
	 * 
	 * @param {*} e 
	 * @returns void
	 */
	epdfGf.onPrevPage = function(e) {
		var epdfInstance = canvasElement( e.target.dataset.field, e.target.dataset.form );
		if ( null == epdfInstance ) {
			return;
		}
		if (Number(epdfInstance.dataset.pageNum) <= 1) {
			return;
		}
		epdfInstance.dataset.pageNum--;
		queueRenderPage(epdfInstance);
		togglePrevNextButtons(epdfInstance);
	}

	/**
	 * Handler for the Next Page button.
	 * 
	 * @param {*} e 
	 * @returns void
	 */
	epdfGf.onNextPage = function(e) {
		var epdfInstance = canvasElement( e.target.dataset.field, e.target.dataset.form );
		if ( null == epdfInstance ) {
			return;
		}
		if (Number(epdfInstance.dataset.pageNum) >= pdfDocs[viewerKey( e.target.dataset.field, e.target.dataset.form )].numPages) {
			return;
		}
		epdfInstance.dataset.pageNum++;
		queueRenderPage(epdfInstance);
		togglePrevNextButtons(epdfInstance);
	}

	/**
	 * Handler for the Zoom In button.
	 * 
	 * @param {*} e 
	 * @returns void
	 */
	epdfGf.onZoomIn = function(e) {
		var epdfInstance = canvasElement( e.target.dataset.field, e.target.dataset.form );
		if ( null == epdfInstance ) {
			return;
		}
		let newScale = pdfDocs[viewerKey( e.target.dataset.field, e.target.dataset.form )].currentScaleValue;
		newScale = (newScale * scaleDeltaDefault()).toFixed(2);
		newScale = Math.ceil(newScale * 10) / 10;
		newScale = Math.min(scaleMax(), newScale);
		pdfDocs[viewerKey( e.target.dataset.field, e.target.dataset.form )].currentScaleValue = newScale;
		renderPage(epdfInstance, Number(epdfInstance.dataset.pageNum));
	
		// Dispatch an event about the new scale value.
		const event = new CustomEvent( 'epdf_gf_scale_value', { detail: newScale });
		window.dispatchEvent(event);
	}

	/**
	 * Handler for the Zoom Out button.
	 * 
	 * @param {*} e 
	 * @returns void
	 */
	epdfGf.onZoomOut = function(e) {
		var epdfInstance = canvasElement( e.target.dataset.field, e.target.dataset.form );
		if ( null == epdfInstance ) {
			return;
		}
		let newScale = pdfDocs[viewerKey( e.target.dataset.field, e.target.dataset.form )].currentScaleValue;
		newScale = (newScale / scaleDeltaDefault()).toFixed(2);
		newScale = Math.floor(newScale * 10) / 10;
		newScale = Math.max(scaleMin(), newScale);
		pdfDocs[viewerKey( e.target.dataset.field, e.target.dataset.form )].currentScaleValue = newScale;
		renderPage(epdfInstance, Number(epdfInstance.dataset.pageNum));
	
		// Dispatch an event about the new scale value.
		const event = new CustomEvent( 'epdf_gf_scale_value', { detail: newScale });
		window.dispatchEvent(event);
	}

}( window.epdfGf = window.epdfGf || {} ));
