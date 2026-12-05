# kernel-contract Specification

## Purpose

The kernel-contract capability defines the deterministic, integer-only primitives and boundary rules that every SUFOB simulation rule builds on, so combat and overworld math stays headless-testable and reproducible.

## Requirements

### Requirement: Integer floor division

The kernel SHALL divide a safe-integer dividend by a non-zero safe-integer divisor and return the exact mathematical quotient rounded toward negative infinity, in one rounding step at the end. A safe integer has absolute value at most 2^53 - 1. A zero quotient MUST be 0, never negative zero. A zero divisor, or any operand that is not a safe integer, MUST be rejected and produce no quotient. Operands may be any number, including non-integers; every quotient produced is a safe integer.

#### Scenario: Exact positive division needs no rounding

- **GIVEN** a dividend of 6 and a divisor of 3
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 2

#### Scenario: Positive inexact quotient rounds down, not to nearest

- **GIVEN** a dividend of 7 and a divisor of 2 (exact quotient 3.5)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 3, not 4

#### Scenario: Negative dividend rounds toward negative infinity, not toward zero

- **GIVEN** a dividend of -7 and a divisor of 2 (exact quotient -3.5)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -4, not -3

#### Scenario: Negative divisor rounds toward negative infinity, not toward zero

- **GIVEN** a dividend of 7 and a divisor of -2 (exact quotient -3.5)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -4, not -3

#### Scenario: Both operands negative give a positive quotient rounded down

- **GIVEN** a dividend of -7 and a divisor of -2 (exact quotient 3.5)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 3, not 4

#### Scenario: Exact negative division is not shifted down by one

- **GIVEN** a dividend of -6 and a divisor of 3
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -2, not -3

#### Scenario: Small negative quotient floors to minus one

- **GIVEN** a dividend of -1 and a divisor of 5 (exact quotient -0.2)
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -1, not 0 and not negative zero

#### Scenario: Zero dividend with a negative divisor gives plain zero

- **GIVEN** a dividend of 0 and a divisor of -5
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 0, not negative zero

#### Scenario: Largest safe positive dividend keeps full precision

- **GIVEN** a dividend of 9007199254740991 and a divisor of 2
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is 4503599627370495, with no truncation to 32 bits

#### Scenario: Largest safe negative dividend keeps full precision and floors

- **GIVEN** a dividend of -9007199254740991 and a divisor of 2
- **WHEN** the kernel performs integer floor division
- **THEN** the quotient is -4503599627370496

#### Scenario: Zero divisor is rejected

- **GIVEN** a dividend of 7 and a divisor of 0
- **WHEN** the kernel performs integer floor division
- **THEN** the call does not throw, and it returns a result whose `ok` is false and that has no `quotient` field

#### Scenario: Non-integer operand is rejected

- **GIVEN** a dividend of 7.5 and a divisor of 2
- **WHEN** the kernel performs integer floor division
- **THEN** the call does not throw, and it returns a result whose `ok` is false and that has no `quotient` field

#### Scenario: Operand outside the safe-integer range is rejected

- **GIVEN** a dividend of 9007199254740992 and a divisor of 1
- **WHEN** the kernel performs integer floor division
- **THEN** the call does not throw, and it returns a result whose `ok` is false and that has no `quotient` field
