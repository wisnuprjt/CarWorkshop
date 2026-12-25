<?php

namespace Tests\Unit\Support;

use App\Support\Money;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** Money arithmetic uses integer cents so totals never suffer floating-point drift. */
class MoneyTest extends TestCase
{
    #[DataProvider('validAmounts')]
    public function test_converts_decimal_strings_to_cents(string|int $amount, int $expectedCents): void
    {
        $this->assertSame($expectedCents, Money::toCents($amount));
    }

    public static function validAmounts(): array
    {
        return [
            'whole number' => ['1500000', 150000000],
            'two decimals' => ['650000.00', 65000000],
            'one decimal' => ['0.5', 50],
            'integer input' => [12, 1200],
            'zero' => ['0.00', 0],
        ];
    }

    public function test_formats_cents_as_two_decimal_string(): void
    {
        $this->assertSame('1500000.00', Money::fromCents(150000000));
        $this->assertSame('0.05', Money::fromCents(5));
        $this->assertSame('0.00', Money::fromCents(0));
    }

    public function test_avoids_floating_point_errors(): void
    {
        // 0.1 + 0.2 !== 0.3 with floats; with cents it is exact.
        $this->assertSame('0.30', Money::fromCents(Money::toCents('0.10') + Money::toCents('0.20')));
        $this->assertSame('3000000.03', Money::fromCents(Money::toCents('1000000.01') * 3));
    }

    #[DataProvider('invalidAmounts')]
    public function test_rejects_invalid_amounts(string $amount): void
    {
        $this->expectException(InvalidArgumentException::class);
        Money::toCents($amount);
    }

    public static function invalidAmounts(): array
    {
        return ['negative' => ['-1.00'], 'three decimals' => ['1.005'], 'text' => ['abc'], 'empty' => ['']];
    }

    public function test_rejects_negative_cents(): void
    {
        $this->expectException(InvalidArgumentException::class);
        Money::fromCents(-1);
    }
}
