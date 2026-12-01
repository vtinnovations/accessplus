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

namespace VTInnovations\AccessPlus\Tests\Alt;

use Doctrine\DBAL\Connection;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;
use VTInnovations\AccessPlus\Alt\AltSuggestionService;
use VTInnovations\AccessPlus\Alt\AltTextGenerator;
use VTInnovations\AccessPlus\Alt\ImageLoader;
use VTInnovations\AccessPlus\Alt\MetaWriter;
use VTInnovations\AccessPlus\Fix\AuditLogger;
use VTInnovations\AccessPlus\Media\UsedImageCollector;
use VTInnovations\AccessPlus\Security\SealedPackageReader;
use VTInnovations\AccessPlus\State\DomainInventory;
use VTInnovations\AccessPlus\State\RegistrationStore;
use VTInnovations\AccessPlus\State\RootScope;
use VTInnovations\AccessPlus\State\RuntimeConfig;
use VTInnovations\AccessPlus\State\SiteStatusProvider;
use VTInnovations\AccessPlus\State\UsageLedger;
use VTInnovations\AccessPlus\Tests\Support\TestPackageFactory;

/**
 * The AI alt-text allowance: a demo licence (the `demo` package OR a Pro
 * flagged `license_is_demo`) is capped at a cumulative 25 images per install;
 * any non-demo licence is unlimited.
 *
 * Only the licence gate at the top of generateForMissing() is exercised: it
 * runs before any database, image or AI work. With the allowance spent, a demo
 * install stops with the "limit reached" message; an install that passes the
 * gate goes on to the egress kill-switch, which is on by default in a fresh
 * RuntimeConfig and stops the run there with the "blocked" message — proof the
 * cap did not apply, without making any external call.
 */
final class AltSuggestionServiceTest extends TestCase
{
    private const LIMIT_REACHED = 'alt.demo_limit_reached_message';
    private const PASSED_LICENCE_GATE = 'alt.generation_blocked_message';

    private TestPackageFactory $factory;

    private string $projectDir;

    protected function setUp(): void
    {
        if (!\function_exists('sodium_crypto_sign_keypair')) {
            self::markTestSkipped('libsodium is not available in this runtime.');
        }

        $this->factory = new TestPackageFactory();
        $this->projectDir = sys_get_temp_dir() . '/accessplus-alt-test-' . bin2hex(random_bytes(6));
    }

    protected function tearDown(): void
    {
        if (is_dir($this->projectDir)) {
            exec('rm -rf ' . escapeshellarg($this->projectDir));
        }
    }

    public function testDemoPackageIsCappedAtTwentyFiveImages(): void
    {
        $this->store(5, ['license_package' => 'demo']);
        $this->spendAltAllowance(25);

        $this->assertStopsAtLimit($this->service()->generateForMissing(100)->message);
    }

    public function testDemoFlagOnProIsCappedAtTwentyFiveImages(): void
    {
        $this->store(5, ['license_package' => 'pro', 'license_is_demo' => true]);
        $this->spendAltAllowance(25);

        $this->assertStopsAtLimit($this->service()->generateForMissing(100)->message);
    }

    public function testDemoWithAllowanceLeftMayStillGenerate(): void
    {
        $this->store(5, ['license_package' => 'pro', 'license_is_demo' => true]);
        $this->spendAltAllowance(24);

        $this->assertPassesLicenceGate($this->service()->generateForMissing(100)->message);
    }

    public function testNonDemoProIsNotCapped(): void
    {
        $this->store(5, ['license_package' => 'pro']);
        $this->spendAltAllowance(25);

        $this->assertPassesLicenceGate($this->service()->generateForMissing(100)->message);
    }

    public function testLifetimeProIsNotCapped(): void
    {
        $this->store(5, ['license_lifetime' => true, 'license_expires_at' => null]);
        $this->spendAltAllowance(25);

        $this->assertPassesLicenceGate($this->service()->generateForMissing(100)->message);
    }

    /**
     * @dataProvider nonTrueDemoFlags
     */
    public function testNonTrueDemoFlagOnProIsNotCapped(mixed $flag): void
    {
        $this->store(5, ['license_package' => 'pro', 'license_is_demo' => $flag]);
        $this->spendAltAllowance(25);

        $this->assertPassesLicenceGate($this->service()->generateForMissing(100)->message);
    }

    /**
     * @return iterable<string, array{mixed}>
     */
    public static function nonTrueDemoFlags(): iterable
    {
        yield 'false' => [false];
        yield 'null' => [null];
        yield 'string yes' => ['yes'];
        yield 'int 1' => [1];
    }

    /**
     * The allowance is install-wide (tl_files is shared): one real licence on
     * any root lifts the cap, exactly as before.
     */
    public function testOneNonDemoRootLiftsTheCapForTheInstall(): void
    {
        $roots = [
            ['id' => 5, 'dns' => 'example.com', 'language' => 'de', 'title' => 'A', 'useSSL' => 1],
            ['id' => 6, 'dns' => 'other.example', 'language' => 'en', 'title' => 'B', 'useSSL' => 1],
        ];
        $this->store(5, ['license_package' => 'pro', 'license_is_demo' => true]);
        $this->store(6, [
            'license_package' => 'pro',
            'license_domain' => 'other.example',
            'license_domains' => ['other.example'],
        ]);
        $this->spendAltAllowance(25);

        $this->assertPassesLicenceGate($this->service($roots)->generateForMissing(100)->message);
    }

    public function testTwoDemoRootsShareOneCap(): void
    {
        $roots = [
            ['id' => 5, 'dns' => 'example.com', 'language' => 'de', 'title' => 'A', 'useSSL' => 1],
            ['id' => 6, 'dns' => 'other.example', 'language' => 'en', 'title' => 'B', 'useSSL' => 1],
        ];
        $this->store(5, ['license_package' => 'demo']);
        $this->store(6, [
            'license_package' => 'pro',
            'license_is_demo' => true,
            'license_domain' => 'other.example',
            'license_domains' => ['other.example'],
        ]);
        $this->spendAltAllowance(25);

        $this->assertStopsAtLimit($this->service($roots)->generateForMissing(100)->message);
    }

    public function testNoLicenceIsStillBlockedOutright(): void
    {
        $message = $this->service()->generateForMissing(100)->message;

        self::assertStringContainsString('command.no_license_error', $message);
    }

    // ---- helpers -----------------------------------------------------------

    private function assertStopsAtLimit(string $message): void
    {
        self::assertStringContainsString(self::LIMIT_REACHED, $message);
    }

    private function assertPassesLicenceGate(string $message): void
    {
        self::assertStringNotContainsString(self::LIMIT_REACHED, $message);
        self::assertStringContainsString(self::PASSED_LICENCE_GATE, $message);
    }

    /**
     * @param array<string, mixed> $overrides
     */
    private function store(int $rootId, array $overrides): void
    {
        $document = $this->factory->document($overrides);
        $bytes = $this->factory->bytes($document);
        $envelope = $this->factory->envelope($bytes, (int) $document['license_version']);

        (new RegistrationStore($this->projectDir))->commit($rootId, $bytes, $envelope, static fn () => null);
    }

    private function spendAltAllowance(int $images): void
    {
        $ledger = new UsageLedger($this->projectDir);
        self::assertSame($images, $ledger->reserveUpTo(0, 'alt_images', SiteStatusProvider::DEMO_ALT_IMAGE_LIMIT, $images));
    }

    /**
     * @param list<array<string, mixed>>|null $roots
     */
    private function service(?array $roots = null): AltSuggestionService
    {
        $roots ??= [['id' => 5, 'dns' => 'example.com', 'language' => 'de', 'title' => 'A', 'useSSL' => 1]];

        $connection = $this->createMock(Connection::class);
        $connection->method('fetchAllAssociative')->willReturn($roots);

        $scope = new RootScope($connection);
        $stack = new RequestStack();
        $stack->push(Request::create('https://example.com/'));

        $provider = new SiteStatusProvider(
            new RegistrationStore($this->projectDir),
            new SealedPackageReader($this->factory->anchors()),
            new DomainInventory($scope, $stack),
            $scope,
        );

        // Never reached by the licence gate under test; built without their
        // own dependencies so any accidental use fails loudly.
        $unused = static fn (string $class): object => (new \ReflectionClass($class))->newInstanceWithoutConstructor();

        return new AltSuggestionService(
            $connection,
            $unused(AltTextGenerator::class),
            $unused(ImageLoader::class),
            $unused(MetaWriter::class),
            $unused(AuditLogger::class),
            new RuntimeConfig($this->projectDir),
            $unused(UsedImageCollector::class),
            $provider,
            new UsageLedger($this->projectDir),
            new NullLogger(),
        );
    }
}
