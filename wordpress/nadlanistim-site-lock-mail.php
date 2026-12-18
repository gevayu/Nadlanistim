<?php
/**
 * Plugin Name: Nadlanistim Site Lock Mail
 * Description: Mails the Next.js site's password of the day (the pre-launch lock) right after midnight Israel time.
 *
 * Lives in wp-content/mu-plugins on nadlanistim-cms.bold-move.co.il. Source of truth: wordpress/ in the site repo.
 * Needs two constants in wp-config: NADLANISTIM_SITE_LOCK_SECRET (the same value as SITE_LOCK_SECRET on Vercel) and
 * NADLANISTIM_SITE_LOCK_MAIL_TO (who gets the mail; kept out of this public repo). Without both, does nothing.
 * nadlanistim_site_lock_password() must stay identical to dailyPassword() in lib/site-lock.ts:
 * for secret "test-secret" and date 2026-12-19 both give "7ste-r28m" (lib/site-lock.test.mjs).
 *
 * WP cron is off on this site and xCloud's server cron runs it every 5 minutes, so the mail leaves within
 * about 5 minutes of midnight. One mail a day: an option named after the date is the lock (add_option fails
 * if another run already took it). A failed send releases it, so the next run tries again.
 */

function nadlanistim_site_lock_password( $secret, $date ) {
	$alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
	$mac      = hash_hmac( 'sha256', 'nadlanistim-site-lock:' . $date, $secret, true );
	$chars    = '';
	for ( $i = 0; $i < 8; $i++ ) {
		$chars .= $alphabet[ ord( $mac[ $i ] ) % strlen( $alphabet ) ];
	}
	return substr( $chars, 0, 4 ) . '-' . substr( $chars, 4 );
}

add_filter(
	'cron_schedules',
	function ( $schedules ) {
		$schedules['nad_five_minutes'] = array(
			'interval' => 300,
			'display'  => 'Every 5 minutes',
		);
		return $schedules;
	}
);

add_action(
	'init',
	function () {
		if ( ! wp_next_scheduled( 'nadlanistim_site_lock_mail' ) ) {
			wp_schedule_event( time(), 'nad_five_minutes', 'nadlanistim_site_lock_mail' );
		}
	}
);

add_action( 'nadlanistim_site_lock_mail', 'nadlanistim_site_lock_mail_send' );

function nadlanistim_site_lock_mail_send() {
	if ( ! defined( 'NADLANISTIM_SITE_LOCK_SECRET' ) || ! defined( 'NADLANISTIM_SITE_LOCK_MAIL_TO' ) ) {
		return;
	}
	$now  = new DateTime( 'now', new DateTimeZone( 'Asia/Jerusalem' ) );
	$date = $now->format( 'Y-m-d' );
	$flag = 'nad_site_lock_mailed_' . $date;
	if ( ! add_option( $flag, time(), '', false ) ) {
		return; // Already sent today, or another run is sending.
	}

	$password = nadlanistim_site_lock_password( NADLANISTIM_SITE_LOCK_SECRET, $date );
	$days     = array( 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת' );
	$day      = 'יום ' . $days[ (int) $now->format( 'w' ) ] . ' ' . $now->format( 'j.n.Y' );
	$subject  = 'סיסמת האתר ל' . $day . ': ' . $password;
	$body     = "הסיסמה לאתר הנדלניסטים ל{$day}:\n\n{$password}\n\n"
		. "היא עובדת עד חצות. הסיסמה של אתמול כבר לא נכנסת, ומי שנכנס אתמול יתבקש להקליד את החדשה.\n";

	if ( wp_mail( NADLANISTIM_SITE_LOCK_MAIL_TO, $subject, $body, array( 'Content-Type: text/plain; charset=UTF-8' ) ) ) {
		$yesterday = ( clone $now )->modify( '-1 day' )->format( 'Y-m-d' );
		delete_option( 'nad_site_lock_mailed_' . $yesterday );
	} else {
		delete_option( $flag );
	}
}
