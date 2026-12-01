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

namespace VTInnovations\AccessPlus\Tests\State;

use PHPUnit\Framework\TestCase;
use VTInnovations\AccessPlus\State\PackageDisplay;

/**
 * The licence section's package value: exactly Free, Pro or Demo, resolved
 * flag first, then the package string. Display only.
 */
final class PackageDisplayTest extends TestCase
{
    public function testDemoFlagOnProPackageIsDemo(): void
    {
        self::assertSame(PackageDisplay::DEMO, PackageDisplay::resolve('pro', true));
    }

    public function testProPackageWithoutFlagIsPro(): void
    {
        self::assertSame(PackageDisplay::PRO, PackageDisplay::resolve('pro', false));
    }

    public function testFreePackageWithoutFlagIsFree(): void
    {
        self::assertSame(PackageDisplay::FREE, PackageDisplay::resolve('free', false));
    }

    public function testDemoPackageWithoutFlagIsDemo(): void
    {
        self::assertSame(PackageDisplay::DEMO, PackageDisplay::resolve('demo', false));
    }

    public function testPackageStringIsMatchedCaseInsensitively(): void
    {
        self::assertSame(PackageDisplay::PRO, PackageDisplay::resolve('PRO', false));
    }

    /**
     * An unknown or empty package (e.g. an authentic withdrawn state carries
     * none) has no label of its own; the section renders the empty marker.
     */
    public function testUnknownOrEmptyPackageHasNoLabel(): void
    {
        self::assertNull(PackageDisplay::resolve('', false));
        self::assertNull(PackageDisplay::resolve('yearly', false));
        self::assertNull(PackageDisplay::resolve('trial', false));
    }
}
