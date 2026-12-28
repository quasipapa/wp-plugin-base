const { test, expect } = require( '@playwright/test' );

// Runs in the complete gate (WordPress version of .wp-env.test.json) and in the
// minimum lane (.wp-env.minimum.json). Replace it when you replace the example
// block; the minimum lane needs at least one test in tests/e2e/.
const baseURL = process.env.WP_E2E_BASE_URL;
const blockName = '{{SLUG}}/example';
const message = 'Saved by the WordPress E2E test';

test.describe( 'Example block in WordPress', () => {
	test.skip(
		! baseURL,
		'Set WP_E2E_BASE_URL to run against an isolated WordPress instance.'
	);

	test( 'edits in the editor canvas, stores its attribute and renders it', async ( {
		page,
	} ) => {
		await page.goto( `${ baseURL }/wp-login.php` );
		// WordPress focuses the username field 200 ms after the page loads.
		// Filling in the password at that moment would put it into the
		// username field.
		await expect( page.locator( '#user_login' ) ).toBeFocused();
		await page.locator( '#user_login' ).fill( 'admin' );
		await page.locator( '#user_pass' ).fill( 'password' );
		await Promise.all( [
			page.waitForURL( /wp-admin/ ),
			page.locator( '#wp-submit' ).click(),
		] );

		await page.goto( `${ baseURL }/wp-admin/post-new.php` );
		await page.waitForFunction( () =>
			Boolean(
				window.wp?.blocks && window.wp?.data?.select( 'core/editor' )
			)
		);

		// The editor script registers the block type. WordPress skips the
		// script when one of its dependencies, such as react-jsx-runtime, is
		// missing, so this fails below the supported minimum.
		expect(
			await page.evaluate(
				( name ) => Boolean( window.wp.blocks.getBlockType( name ) ),
				blockName
			)
		).toBe( true );

		await page.evaluate( ( name ) => {
			window.wp.data
				.dispatch( 'core/block-editor' )
				.resetBlocks( [ window.wp.blocks.createBlock( name ) ] );
		}, blockName );

		// Below WordPress 7.1 the canvas is an iframe only while every
		// registered block declares API version 3.
		const block = page
			.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( `[data-type="${ blockName }"]` );
		await block.getByLabel( 'Message' ).fill( message );
		// Both stylesheets of the block apply inside the canvas: style.scss
		// sets the border, editor.scss the background.
		await expect( block ).toHaveCSS( 'border-top-style', 'solid' );
		await expect( block ).toHaveCSS(
			'background-color',
			'rgb(240, 240, 240)'
		);

		const saved = await page.evaluate( async () => {
			window.wp.data.dispatch( 'core/editor' ).editPost( {
				title: 'Example block E2E test',
				status: 'publish',
			} );
			await window.wp.data.dispatch( 'core/editor' ).savePost();
			const editor = window.wp.data.select( 'core/editor' );
			return {
				id: editor.getCurrentPostId(),
				permalink: editor.getPermalink(),
			};
		} );
		expect( saved.id ).toBeGreaterThan( 0 );

		await page.goto(
			`${ baseURL }/wp-admin/post.php?post=${ saved.id }&action=edit`
		);
		await page.waitForFunction(
			() =>
				window.wp?.data?.select( 'core/block-editor' )?.getBlocks()
					.length > 0
		);
		expect(
			await page.evaluate(
				() =>
					window.wp.data
						.select( 'core/block-editor' )
						.getBlocks()[ 0 ]
			)
		).toMatchObject( { name: blockName, attributes: { message } } );

		await page.goto( saved.permalink );
		await expect(
			page.getByText( message, { exact: true } )
		).toBeVisible();
	} );
} );
