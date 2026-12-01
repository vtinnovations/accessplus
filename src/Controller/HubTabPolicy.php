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

namespace VTInnovations\AccessPlus\Controller;

use VTInnovations\AccessPlus\State\SiteStatus;

/**
 * Which hub tabs a Demo licence may not open.
 *
 * The hub's own gate only asks "is this root licensed at all?" (Demo or Pro),
 * because Demo legitimately needs the hub for AI alt text, the frontend scan
 * and the licence screen. The tabs listed here run Pro-only work directly from
 * their POST handlers (PDF check, AI subtitle generation/approval, AI plain
 * language generation/approval), so they additionally require a FULL licence
 * for the selected root — checked before the tab module runs, so none of its
 * actions can execute.
 *
 * The CLI equivalents already gate on {@see \VTInnovations\AccessPlus\State\SiteStatusProvider::hasAnyFullyLicensed()}.
 */
final class HubTabPolicy
{
    /** Tabs that require a full (non-demo) Pro licence for the selected root. */
    public const PRO_ONLY_TABS = ['pdf', 'subtitle', 'simple'];

    public static function requiresFullLicence(string $tab): bool
    {
        return \in_array($tab, self::PRO_ONLY_TABS, true);
    }

    public static function mayOpen(string $tab, SiteStatus $status): bool
    {
        if (!$status->isActive()) {
            return false;
        }

        return !self::requiresFullLicence($tab) || $status->isFullyLicensed();
    }
}
