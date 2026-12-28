=== Embed PDF for Gravity Forms ===

Contributors: salzano
Tags: gravityforms, gravity forms, pdf, inkless
Requires at least: 5.0
Tested up to: 7.1.4
Requires PHP: 7.0
Stable tag: 1.2.2
License: GPLv3
License URI: https://www.gnu.org/licenses/gpl-3.0.html
 
An add-on for Gravity Forms. Provides a PDF Viewer field.


== Description ==
 
Embed PDF for Gravity Forms provides a PDF Viewer field type. Include PDF files in forms without requiring users to download the PDFs. Supports multi-page documents for PDF flipbooks in Gravity Forms. Provides zoom controls.

= Features = 

* Drag a PDF Viewer field onto any Gravity Form
* Choose PDF from Media Library or provide local URL
* Set default zoom level
* Supports multi-page PDFs
* Show one page at a time or all pages stacked vertically
* Previews PDFs in the block editor
* Supports Dynamic Population

= Demo =

[https://breakfastco.xyz/embed-pdf-gravityforms/](https://breakfastco.xyz/embed-pdf-gravityforms/)

Have an idea for a new feature? Please create an Issue on Github or Support Topic on wordpress.org.


== Installation ==
 
1. Search for Embed PDF for Gravity Forms in the Add New tab of the dashboard plugins page and press the Install Now button
1. Activate the plugin through the 'Plugins' menu in WordPress
1. Open the form editor through the 'Forms' menu in WordPress
1. Add a 'PDF Viewer' field from the Advanced Fields tab in the form editor.


== Frequently Asked Questions ==
 
= How can I suggest a new feature for this plugin? =
 
Please create an [Issue on Github](https://github.com/breakfastco/embed-pdf-gravityforms/issues) or Support Topic on wordpress.org.


== Screenshots ==

1. Screenshot of a PDF embedded in a Gravity Form. 
1. Screenshot of a PDF Viewer field type in the Gravity Forms form editor Advanced Fields tab.
1. Screenshot of the form editor sidebar showing the PDF Viewer field settings.


== Changelog ==

= 1.2.2 =
* [Fixed] Loads translations for text in JavaScript files, including PDF error messages and form editor buttons.
* [Fixed] Stops looking for translations in a folder that does not exist.
* [Changed] Updates the translation files.
* [Changed] Raises the minimum WordPress version to 5.0.

= 1.2.1 =
* [Fixed] Fixes blurry PDFs on phones and other high resolution screens.
* [Fixed] Fixes pages left at the wrong size after pressing the zoom buttons quickly.

= 1.2.0 =
* [Added] Adds a "Show all pages" setting to the PDF Viewer field. Stacks all pages vertically and replaces the previous and next buttons with a page count. Off by default.
* [Fixed] Loads PDFs in the block editor when a Gravity Forms block contains a PDF Viewer field.
* [Fixed] Fixes viewers on pages containing two or more forms when the PDF Viewer fields have the same field ID.
* [Fixed] Prevents inline scripts attached to pdf.js by other code from being loaded as ES modules.
* [Fixed] Fixes viewers not loading when pdf.js finishes loading before the viewer script.
* [Fixed] Stops this plugin from trying to load viewers that belong to Embed PDF for WPForms when both are active.
* [Changed] Updates the translation files.
* [Changed] Corrects the minimum PHP version to 7.0.
* [Changed] Bumps tested up to version to 7.1.4.

= 1.1.6 =
* [Fixed] Updates pdf.js to 6.2.108.
* [Fixed] Reinitializes viewers on AJAX-enabled forms after HTML is replaced. Viewers on pages greater than one were broken when Gravity Forms AJAX feature was enabled.
* [Fixed] Adds type="button" to the previous, next, zoom out, and zoom in buttons on the viewer. The lack of these attributes prevented a user from using the enter key in another field to submit the form/page.
* [Changed] Loads pdf.js as an ES module.
* [Changed] Bumps tested up to version to 7.0.2.

= 1.1.5 =
* [Fixed] Ensure user can upload files before downloading a file from a link they provide in the form editor. Ensure the file user provided to download is of an allowed mime type.
* [Changed] Bumps tested up to version to 7.0.

= 1.1.4 =
* [Added] Includes all translation files in a folder /languages.
* [Changed] Bumps tested up to version to 6.7.1.

= 1.1.3 =
* [Fixed] Always returns viewer controls when the field inputs are requested despite having no PDF URL to display. Add-ons to this plugin may populate PDFs into viewers after the page loads.
* [Fixed] Enqueues the form editor JavaScript only in the form editor.
* [Changed] Changes the tested up to version to 6.4.3.

= 1.1.2 =
* [Fixed] Adds compatibility with language packs for translation.
* [Changed] Changes the tested up to version to 6.4.2.

= 1.1.1 =
* [Fixed] Fixes a bug in the uninstaller that prevented the plugin from removing all database rows.
* [Changed] Changes the tested up to version to 6.4.1.

= 1.1.0 =
* [Added] Adds a Download PDF into Media Library button to the CORS error messages for users that have the upload_files capability.
* [Fixed] Fixes the Choose PDF button not working for users without access to the Media Library by telling users why it does not work. The upload_files capability is required to use the Media Library dashboard features like the modal this button opens.
* [Fixed] Avoid errors when two copies of this plugin are activated at the same time.
* [Fixed] Adds a "file not found" error to the form editor so users know that PDF files are missing without previewing the form.
* [Fixed] Changes CSS so the previous, next, zoom in, and zoom out buttons look better on smaller screens.

= 1.0.4 =
* [Fixed] Splits scripting for the Form Editor out into its own file so only necessary scripts are loading in the form editor and on the front end where the field appears.
* [Changed] Updates banner art.

= 1.0.3 =
* [Fixed] Moves inline JavaScript required for each PDF Viewer field to the register_form_init_scripts() method of the Gravity Forms Field Framework.
* [Fixed] Stops writing errors to the browser developer console unless SCRIPT_DEBUG is enabled.

= 1.0.2 =
* [Fixed] Save the PDF URL with the entry when the form is submitted.
* [Changed] Changes the tested up to version to 6.3.0.

= 1.0.1 =
* [Fixed] Corrects stable tag to 1.0.1. The previous version had an incorrect stable tag version of 3.1.1.
* [Fixed] Prevent errors around defining constants if a user accidentally runs two copies of the plugin.
* [Fixed] Updates LICENSE with a copy of the GPLv3.

= 1.0.0 =
* [Added] First version.


== Upgrade Notice ==

= 1.2.2 =
Translates PDF error messages and form editor buttons. Requires WordPress 5.0 or newer.

= 1.2.1 =
Fixes blurry PDFs on phones and other high resolution screens.

= 1.2.0 =
Adds a setting to show all pages of a PDF stacked vertically. Fixes viewers in the block editor and on pages with more than one form. Bumps tested up to version to 7.1.4.

= 1.1.6 =
Updates pdf.js to 6.2.108. Fixes viewers on multi-page forms with AJAX enabled. Bumps tested up to version to 7.0.2.

= 1.1.5 =
Bumps tested up to version to 7.0. Ensure user can upload files before downloading a file from a link they provide in the form editor. Ensure the file user provided to download is of an allowed mime type.

= 1.1.4 =
Includes all translation files in a folder /languages. Bumps tested up to version to 6.7.1.

= 1.1.3 =
Always returns viewer controls when the field inputs are requested despite having no PDF URL to display. Add-ons to this plugin may populate PDFs into viewers after the page loads. Enqueues the form editor JavaScript only in the form editor. Changes the tested up to version to 6.4.3.

= 1.1.2 =
Adds compatibility with language packs for translation. Changes the tested up to version to 6.4.2.

= 1.1.1 =
Fixes a bug in the uninstaller that prevented the plugin from removing all database rows. Changes the tested up to version to 6.4.1.

= 1.1.0 =
Adds a Download PDF into Media Library button to the CORS error messages for users with upload_files capability. Fixes the Choose PDF button not working for users without access to the Media Library. Avoid errors when two copies of this plugin are activated. t previewing the form.

= 1.0.0 =
First version.