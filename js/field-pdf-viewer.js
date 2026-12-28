(function( epdfGf, undefined ) {

	// Spin up script. Initializes all the viewers after the ESM bootstrap loads.
	window.addEventListener( 'epdf_gf_pdfjs_worker_set', function(e) {
		initViewers();
		maybeObserveBlockEditor();
	});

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
	 * All are keyed by viewerKey() because field IDs are only unique within a
	 * form, and a page can contain more than one form.
	 */
	var pdfDocs = {};
	var pdfLoadingTasks = {};
	var pdfRenders = {};
	// Matches only this plugin's viewers. Embed PDF for WPForms uses the same classes.
	const viewerSelector = '.epdf-container canvas.epdf[id$="_embed_pdf_gravityforms"]';
	// Viewers showing all pages, see showAllPages().
	var pdfStacks = {};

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
		var selector = viewerSelector;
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
		var seen = new WeakSet( document.querySelectorAll( viewerSelector ) );
		new MutationObserver( function() {
			document.querySelectorAll( viewerSelector ).forEach( function( el ) {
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
	 * Get page info from document, resize canvas accordingly, and render page.
	 * Replaces a render in progress because pdf.js will not draw on the same
	 * canvas twice at once.
	 *
	 * @param {HTMLCanvasElement} epdfInstance
	 * @param {number} pageNum Page number.
	 * @returns void
	 */
	function renderPage( epdfInstance, pageNum ) {
		if ( isNaN( Number(pageNum) ) ) {
			pageNum = 1;
		}
		var key = viewerKey( epdfInstance.dataset.field, epdfInstance.dataset.form );
		var pdfDoc = pdfDocs[key];
		if ( pdfRenders[key] && pdfRenders[key].task ) {
			pdfRenders[key].task.cancel();
		}
		var render = { task: null };
		pdfRenders[key] = render;

		// Using promise to fetch the page
		pdfDoc.getPage(pageNum).then(function(page) {
			if ( pdfRenders[key] !== render ) {
				// A newer render replaced this one.
				return;
			}
			var viewport = page.getViewport({scale: pdfDoc.currentScaleValue});
			var transform = sizeCanvas( epdfInstance, viewport );
			epdfInstance.style.width = Math.floor( viewport.width ) + 'px';

			// Render PDF page into canvas context (pdf.js v4+ requires canvas).
			render.task = page.render({
				canvasContext: epdfInstance.getContext('2d'),
				canvas: epdfInstance,
				transform: transform,
				viewport: viewport
			});

			// Wait for rendering to finish
			return render.task.promise.then(function() {
				// Dispatch an event after a page render.
				const event = new CustomEvent( 'epdf_gf_render_page', {
					detail: {
						page: epdfInstance.dataset.pageNum,
						scale: pdfDoc.currentScaleValue,
					},
				});
				window.dispatchEvent(event);
			});
		}).catch(function(error) {
			// Canceling a render rejects its promise.
			if ( pdfRenders[key] === render ) {
				logRenderError( error );
			}
		});

		// Update page counters
		document.getElementById( epdfInstance.id + '_page_num').textContent = pageNum;
	}

	/**
	 * Sets the number of pixels in a canvas to match the screen. Phones and
	 * other high resolution screens have more than one pixel per CSS pixel, and
	 * PDFs look blurry without them. The displayed size is set in CSS.
	 *
	 * @param {HTMLCanvasElement} canvas
	 * @param {Object} viewport A pdf.js page viewport.
	 * @returns {Array} The transform pdf.js needs to fill the canvas.
	 */
	function sizeCanvas( canvas, viewport ) {
		// Large canvases use a lot of memory, and iOS will not draw them.
		var ratio = Math.min(
			window.devicePixelRatio || 1,
			Math.sqrt( maxCanvasPixels() / ( viewport.width * viewport.height ) )
		);
		canvas.width = Math.floor( viewport.width * ratio );
		canvas.height = Math.floor( viewport.height * ratio );
		return [ ratio, 0, 0, ratio, 0, 0 ];
	}

	/**
	 * Half of the 16,777,216 pixel limit in Safari on iOS because viewers
	 * showing all pages draw several at once.
	 */
	function maxCanvasPixels() {
		return 8388608;
	}

	/**
	 * Does this viewer show every page stacked vertically?
	 *
	 * @param {HTMLCanvasElement} epdfInstance
	 * @returns {boolean}
	 */
	function isStacked( epdfInstance ) {
		return 'true' === epdfInstance.dataset.showAllPages;
	}

	/**
	 * Adds a canvas for each page after the first. Pages are drawn as they
	 * approach the viewport and cleared after they leave it because browsers
	 * limit the memory canvases can use, and long PDFs would exceed it.
	 *
	 * @param {HTMLCanvasElement} epdfInstance The canvas for page one.
	 * @returns void
	 */
	function showAllPages( epdfInstance ) {
		var key = viewerKey( epdfInstance.dataset.field, epdfInstance.dataset.form );
		var pdfDoc = pdfDocs[key];

		// Page one's size is the estimate for pages not yet drawn.
		pdfDoc.getPage( 1 ).then( function( firstPage ) {
			if ( pdfDocs[key] !== pdfDoc ) {
				return;
			}
			removeStack( key );
			var size = firstPage.getViewport( { scale: 1 } );
			var stack = { pdfDoc: pdfDoc, pages: [] };
			var previous = epdfInstance;
			for ( var num = 1; num <= pdfDoc.numPages; num++ ) {
				var canvas = epdfInstance;
				if ( num > 1 ) {
					canvas = document.createElement( 'canvas' );
					canvas.className = 'epdf-page';
					previous.after( canvas );
					previous = canvas;
				}
				var page = { num: num, canvas: canvas, width: size.width, height: size.height, near: false, renderTask: null, renderId: 0 };
				stack.pages.push( page );
				sizeStackedPage( page, pdfDoc.currentScaleValue );
				clearStackedPage( page );
			}
			stack.observer = new IntersectionObserver( function( entries ) {
				entries.forEach( function( entry ) {
					var page = stack.pages.find( function( p ) { return p.canvas === entry.target; } );
					if ( page.near === entry.isIntersecting ) {
						return;
					}
					page.near = entry.isIntersecting;
					if ( page.near ) {
						renderStackedPage( stack, page );
					} else {
						clearStackedPage( page );
					}
				});
			}, { rootMargin: '100% 0px' } );
			pdfStacks[key] = stack;
			stack.pages.forEach( function( page ) {
				stack.observer.observe( page.canvas );
			});
		}).catch( logRenderError );
	}

	/**
	 * Sets the displayed size of a page, whether or not it is drawn.
	 */
	function sizeStackedPage( page, scale ) {
		page.canvas.style.width = Math.floor( page.width * scale ) + 'px';
		page.canvas.style.aspectRatio = page.width + ' / ' + page.height;
	}

	/**
	 * Draws one page of a viewer showing all pages.
	 */
	function renderStackedPage( stack, page ) {
		clearStackedPage( page );
		var renderId = page.renderId;
		stack.pdfDoc.getPage( page.num ).then( function( pdfPage ) {
			// Has the page been cleared or drawn again since?
			if ( renderId !== page.renderId ) {
				return;
			}
			var scale = Number( stack.pdfDoc.currentScaleValue );
			var size = pdfPage.getViewport( { scale: 1 } );
			var viewport = pdfPage.getViewport( { scale: scale } );
			page.width = size.width;
			page.height = size.height;
			sizeStackedPage( page, scale );
			var transform = sizeCanvas( page.canvas, viewport );
			page.renderTask = pdfPage.render( {
				canvasContext: page.canvas.getContext( '2d' ),
				canvas: page.canvas,
				transform: transform,
				viewport: viewport
			} );
			return page.renderTask.promise.then( function() {
				window.dispatchEvent( new CustomEvent( 'epdf_gf_render_page', {
					detail: {
						page: String( page.num ),
						scale: stack.pdfDoc.currentScaleValue,
					},
				}));
			});
		}).catch( function( error ) {
			// Canceling a render rejects its promise.
			if ( renderId === page.renderId ) {
				logRenderError( error );
			}
		});
	}

	/**
	 * Stops drawing a page and frees its memory. The page keeps its size.
	 */
	function clearStackedPage( page ) {
		page.renderId++;
		if ( page.renderTask ) {
			page.renderTask.cancel();
			page.renderTask = null;
		}
		page.canvas.width = 0;
		page.canvas.height = 0;
	}

	/**
	 * Removes the canvases added by showAllPages().
	 */
	function removeStack( key ) {
		var stack = pdfStacks[key];
		if ( ! stack ) {
			return;
		}
		stack.observer.disconnect();
		stack.pages.forEach( function( page ) {
			clearStackedPage( page );
			if ( page.num > 1 ) {
				page.canvas.remove();
			}
		});
		delete pdfStacks[key];
	}

	function logRenderError( error ) {
		if ( epdf_gf_pdf_viewer_strings.script_debug ) {
			console.error( '[Embed PDF for Gravity Forms] Rendering a page failed.' );
			console.error( error );
		}
	}

	/**
	 * Draws a viewer again after its scale changes.
	 *
	 * @param {HTMLCanvasElement} epdfInstance
	 * @returns void
	 */
	function renderScale( epdfInstance ) {
		if ( ! isStacked( epdfInstance ) ) {
			renderPage( epdfInstance, Number( epdfInstance.dataset.pageNum ) );
			return;
		}
		var stack = pdfStacks[viewerKey( epdfInstance.dataset.field, epdfInstance.dataset.form )];
		if ( ! stack ) {
			return;
		}
		stack.pages.forEach( function( page ) {
			sizeStackedPage( page, stack.pdfDoc.currentScaleValue );
			if ( page.near ) {
				renderStackedPage( stack, page );
			}
		});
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
		removeStack( key );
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
			removeStack( key );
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

			if ( isStacked( epdfInstance ) ) {
				showAllPages( epdfInstance );
				return;
			}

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
		renderPage(epdfInstance, Number(epdfInstance.dataset.pageNum));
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
		renderPage(epdfInstance, Number(epdfInstance.dataset.pageNum));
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
		renderScale( epdfInstance );
	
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
		renderScale( epdfInstance );
	
		// Dispatch an event about the new scale value.
		const event = new CustomEvent( 'epdf_gf_scale_value', { detail: newScale });
		window.dispatchEvent(event);
	}

	// If the module finished before this classic script registered its listener.
	// Runs last because it needs the members defined above.
	if ( 'undefined' !== typeof pdfjsLib ) {
		initViewers();
		maybeObserveBlockEditor();
	}

}( window.epdfGf = window.epdfGf || {} ));
