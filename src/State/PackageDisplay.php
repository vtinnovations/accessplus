<?php

declare(strict_types=1);

/*
 * AccessPlus
 *
 * Package: vtinnovations/accessplus
 * Copyright: V&T Innovations Team
 * Licence: LGPL-3.0-or-later
 * Website: https://www.v-t.one
 */

namespace VTInnovations\AccessPlus\State;

/**
 * Display-only resolver for the package value in the licence section.
 *
 * Exactly three outcomes — Free, Pro, Demo — resolved in this order, first
 * match wins:
 *
 *   1. signed `license_is_demo === true` → Demo (a demo is a time-limited Pro,
 *      so `license_package` carries `pro` and cannot tell the two apart)
 *   2. package `demo`                    → Demo (older vocabulary)
 *   3. package `free`                    → Free
 *   4. package `pro`                     → Pro
 *
 * Demo is never inferred from anything else: not the term, the lifetime flag,
 * the expiry, a feature name or a free-fallback flag. Term wording (Yearly /
 * Lifetime) is not a package; the "valid until" row already shows it.
 *
 * This class decides WORDING ONLY. It must never be used by a feature gate,
 * entitlement check, quota or ledger — those stay on
 * {@see SiteStatus::isFullyLicensed()} / {@see SiteStatus::isDemo()}.
 */
final class PackageDisplay
{
    public const DEMO = 'demo';
    public const FREE = 'free';
    public const PRO = 'pro';

    /**
     * @return self::DEMO|self::FREE|self::PRO|null null when the package is
     *                                              unknown or empty (e.g. an
     *                                              authentic withdrawn state)
     */
    public static function resolve(string $package, bool $licenseIsDemo): ?string
    {
        if ($licenseIsDemo) {
            return self::DEMO;
        }

        return match (strtolower($package)) {
            'demo' => self::DEMO,
            'free' => self::FREE,
            'pro' => self::PRO,
            default => null,
        };
    }

    public static function forStatus(SiteStatus $status): ?string
    {
        return self::resolve($status->package, $status->licenseIsDemo);
    }
}
