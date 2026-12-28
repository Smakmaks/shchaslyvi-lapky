<?php
/**
 * Plugin Name: Smakmaks — product structured data fix
 * Description: One Product markup per product page: WooCommerce's duplicate block and review markup are dropped; the theme block loses ratings/reviews and gains a "returns not permitted" policy (food products).
 * Version: 1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// WooCommerce's own Product block duplicates the theme's block (same @id),
// which gave Google two aggregate ratings and an incomplete shippingDetails.
add_filter( 'woocommerce_structured_data_product', '__return_empty_array', 99 );
// Review markup is removed from structured data (reviews stay on the page).
add_filter( 'woocommerce_structured_data_review', '__return_empty_array', 99 );

/**
 * Rewrites the theme's Product JSON-LD block.
 *
 * @param string $html Page HTML.
 * @return string
 */
function smakmaks_schema_fix_filter_html( $html ) {
	if ( ! is_string( $html ) || false === strpos( $html, 'smakmaks-product-schema' ) ) {
		return $html;
	}
	$out = preg_replace_callback(
		'#(<script\b[^>]*class=["\']?smakmaks-product-schema["\']?[^>]*>)(.*?)(</script>)#is',
		static function ( $m ) {
			$data = json_decode( trim( $m[2] ), true );
			if ( ! is_array( $data ) || ( $data['@type'] ?? '' ) !== 'Product' ) {
				return $m[0];
			}
			unset( $data['aggregateRating'], $data['review'] );
			$policy = array(
				'@type'                => 'MerchantReturnPolicy',
				'applicableCountry'    => 'UA',
				'returnPolicyCategory' => 'https://schema.org/MerchantReturnNotPermitted',
			);
			if ( isset( $data['offers']['@type'] ) ) {
				$data['offers']['hasMerchantReturnPolicy'] = $policy;
			} elseif ( isset( $data['offers'] ) && is_array( $data['offers'] ) ) {
				foreach ( $data['offers'] as $i => $offer ) {
					if ( is_array( $offer ) ) {
						$data['offers'][ $i ]['hasMerchantReturnPolicy'] = $policy;
					}
				}
			}
			$json = wp_json_encode( $data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
			return false === $json ? $m[0] : $m[1] . $json . $m[3];
		},
		$html
	);
	return is_string( $out ) ? $out : $html;
}

add_action(
	'template_redirect',
	static function () {
		if ( function_exists( 'is_product' ) && is_product() ) {
			ob_start( 'smakmaks_schema_fix_filter_html' );
		}
	},
	99
);
