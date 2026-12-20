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

	test( 'registers in the editor, stores its attribute and renders it', async ( {
		page,
	} ) => {
		await page.goto( `${ baseURL }/wp-login.php` );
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

		const saved = await page.evaluate(
			async ( { name, attributes } ) => {
				const block = window.wp.blocks.createBlock( name, attributes );
				window.wp.data
					.dispatch( 'core/block-editor' )
					.resetBlocks( [ block ] );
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
			},
			{ name: blockName, attributes: { message } }
		);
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
