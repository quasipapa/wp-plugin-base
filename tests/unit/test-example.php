<?php
/**
 * Smoke tests for the example plugin bootstrap.
 *
 * @package {{NAMESPACE}}
 */

/**
 * Tests the example plugin bootstrap.
 */
class Test_Example extends \PHPUnit\Framework\TestCase {

	/**
	 * The version constant holds a version. `npm run check:versions` compares
	 * it with the plugin header, so the test does not repeat the number.
	 *
	 * @return void
	 */
	public function test_version_constant_is_defined(): void {
		$this->assertMatchesRegularExpression( '/^\d+\.\d+\.\d+/', {{NAMESPACE}}_VERSION );
	}

	/**
	 * The block registration callback exists after loading the bootstrap.
	 *
	 * @return void
	 */
	public function test_register_block_function_exists(): void {
		$this->assertTrue(
			function_exists( '{{PREFIX}}_register_block' )
		);
	}
}
