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

namespace VTInnovations\AccessPlus\Tests\Controller;

use Doctrine\DBAL\Connection;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;
use VTInnovations\AccessPlus\Controller\HubTabPolicy;
use VTInnovations\AccessPlus\Security\SealedPackageReader;
use VTInnovations\AccessPlus\State\DomainInventory;
use VTInnovations\AccessPlus\State\RegistrationStore;
use VTInnovations\AccessPlus\State\RootScope;
use VTInnovations\AccessPlus\State\SiteStatus;
use VTInnovations\AccessPlus\State\SiteStatusProvider;
use VTInnovations\AccessPlus\Tests\Support\TestPackageFactory;

/**
 * A Demo licence may open the hub, but not the tabs that run Pro-only work
 * (PDF check, AI subtitles, AI plain language). Every other tab stays open.
 */
final class HubTabPolicyTest extends TestCase
{
    private const ALL_TABS = ['dashboard', 'report', 'pdf', 'alt', 'aria', 'subtitle', 'simple', 'overlay', 'statement', 'audit', 'settings'];

    private TestPackageFactory $factory;

    protected function setUp(): void
    {
        if (!\function_exists('sodium_crypto_sign_keypair')) {
            self::markTestSkipped('libsodium is not available in this runtime.');
        }

        $this->factory = new TestPackageFactory();
    }

    public function testExactlyThePdfSubtitleAndPlainLanguageTabsRequireAFullLicence(): void
    {
        $proOnly = array_values(array_filter(self::ALL_TABS, HubTabPolicy::requiresFullLicence(...)));

        self::assertSame(['pdf', 'subtitle', 'simple'], $proOnly);
    }

    /**
     * @dataProvider demoDocuments
     *
     * @param array<string, mixed> $overrides
     */
    public function testDemoCannotOpenProOnlyTabs(array $overrides): void
    {
        $status = $this->evaluated($overrides);
        self::assertTrue($status->isDemo());

        foreach (HubTabPolicy::PRO_ONLY_TABS as $tab) {
            self::assertFalse(HubTabPolicy::mayOpen($tab, $status), $tab);
        }
    }

    /**
     * @dataProvider demoDocuments
     *
     * @param array<string, mixed> $overrides
     */
    public function testDemoCanStillOpenEveryOtherTab(array $overrides): void
    {
        $status = $this->evaluated($overrides);

        foreach (array_diff(self::ALL_TABS, HubTabPolicy::PRO_ONLY_TABS) as $tab) {
            self::assertTrue(HubTabPolicy::mayOpen($tab, $status), $tab);
        }
    }

    /**
     * @return iterable<string, array{array<string, mixed>}>
     */
    public static function demoDocuments(): iterable
    {
        yield 'pro + license_is_demo' => [['license_is_demo' => true]];
        yield 'legacy demo package' => [['license_package' => 'demo']];
    }

    /**
     * @dataProvider proDocuments
     *
     * @param array<string, mixed> $overrides
     */
    public function testProOpensEveryTab(array $overrides): void
    {
        $status = $this->evaluated($overrides);
        self::assertTrue($status->isFullyLicensed());

        foreach (self::ALL_TABS as $tab) {
            self::assertTrue(HubTabPolicy::mayOpen($tab, $status), $tab);
        }
    }

    /**
     * @return iterable<string, array{array<string, mixed>}>
     */
    public static function proDocuments(): iterable
    {
        yield 'yearly' => [[]];
        yield 'lifetime' => [['license_lifetime' => true, 'license_expires_at' => null]];
        yield 'demo flag false' => [['license_is_demo' => false]];
        yield 'demo flag "yes"' => [['license_is_demo' => 'yes']];
    }

    public function testInactiveLicenceOpensNothing(): void
    {
        $status = SiteStatus::unlicensed(5);

        foreach (self::ALL_TABS as $tab) {
            self::assertFalse(HubTabPolicy::mayOpen($tab, $status), $tab);
        }
    }

    /**
     * @param array<string, mixed> $overrides
     */
    private function evaluated(array $overrides): SiteStatus
    {
        $connection = $this->createMock(Connection::class);
        $connection->method('fetchAllAssociative')->willReturn([
            ['id' => 5, 'dns' => 'example.com', 'language' => 'de', 'title' => 'A', 'useSSL' => 1],
        ]);

        $scope = new RootScope($connection);
        $stack = new RequestStack();
        $stack->push(Request::create('https://example.com/'));

        $provider = new SiteStatusProvider(
            new RegistrationStore(sys_get_temp_dir() . '/accessplus-hub-test-unused'),
            new SealedPackageReader($this->factory->anchors()),
            new DomainInventory($scope, $stack),
            $scope,
        );

        return $provider->evaluate($this->factory->document($overrides), 5);
    }
}
