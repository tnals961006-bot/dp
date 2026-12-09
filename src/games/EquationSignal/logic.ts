import type {
  EquationValidationResult,
  GuessEntry,
  KeyColorState,
  SignalColor,
} from './types';

export const EQUATION_LENGTH = 9;

export const DIGIT_CHARS: readonly string[] = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
];

export const OPERATOR_CHARS: readonly string[] = ['+', '-', '×', '÷', '=', '^'];

export const ALLOWED_CHARS: readonly string[] = [
  ...DIGIT_CHARS,
  ...OPERATOR_CHARS,
];

const ALLOWED_SET = new Set<string>(ALLOWED_CHARS);
const OPERATOR_SET = new Set<string>(OPERATOR_CHARS);
const DIGIT_SET = new Set<string>(DIGIT_CHARS);

export function isOperatorChar(ch: string): boolean {
  return OPERATOR_SET.has(ch);
}

export function isDigitChar(ch: string): boolean {
  return DIGIT_SET.has(ch);
}

export function normalizeKeyboardChar(key: string): string | null {
  if (ALLOWED_SET.has(key)) return key;
  if (key === '*' || key === 'x' || key === 'X') return '×';
  if (key === '/') return '÷';
  return null;
}

function formatComputedValue(val: number): string {
  if (Math.abs(val - Math.round(val)) < 1e-9) {
    return String(Math.round(val));
  }
  return Number(val.toFixed(2)).toString();
}

interface EvalOutcome {
  ok: boolean;
  value?: number;
  error?: string;
}

/**
 * 자체 재귀 하강 수식 파서 (eval() 절대 미사용)
 * 연산 우선순위: ^ (거듭제곱, 우결합) -> ×, ÷ (좌결합) -> +, - (좌결합)
 */
function evaluateExpressionSide(expr: string): EvalOutcome {
  let pos = 0;

  function peek(): string {
    return pos < expr.length ? expr[pos] : '';
  }

  function parseNumber(): EvalOutcome {
    const start = pos;
    while (pos < expr.length && isDigitChar(expr[pos])) {
      pos += 1;
    }
    if (pos === start) {
      return { ok: false, error: '올바른 숫자가 필요한 위치입니다.' };
    }
    const token = expr.slice(start, pos);
    if (token.length > 1 && token[0] === '0') {
      return {
        ok: false,
        error: `불필요한 앞자리 0(${token})은 사용할 수 없습니다. (단독 0만 허용)`,
      };
    }
    const num = Number(token);
    if (!Number.isFinite(num)) {
      return { ok: false, error: '유효하지 않은 숫자입니다.' };
    }
    return { ok: true, value: num };
  }

  function parsePower(): EvalOutcome {
    const baseRes = parseNumber();
    if (!baseRes.ok || baseRes.value === undefined) return baseRes;

    if (peek() === '^') {
      pos += 1;
      const expRes = parsePower(); // right-associative exponentiation
      if (!expRes.ok || expRes.value === undefined) return expRes;
      if (Math.abs(expRes.value) > 40 && Math.abs(baseRes.value) > 1) {
        return { ok: false, error: '거듭제곱 계산 결과가 너무 큽니다.' };
      }
      const powered = Math.pow(baseRes.value, expRes.value);
      if (!Number.isFinite(powered) || Math.abs(powered) > 1e12) {
        return { ok: false, error: '계산 결과가 허용 범위를 초과했습니다.' };
      }
      return { ok: true, value: powered };
    }

    return baseRes;
  }

  function parseTerm(): EvalOutcome {
    let leftRes = parsePower();
    if (!leftRes.ok || leftRes.value === undefined) return leftRes;
    let value = leftRes.value;

    while (peek() === '×' || peek() === '÷') {
      const op = expr[pos];
      pos += 1;
      const rightRes = parsePower();
      if (!rightRes.ok || rightRes.value === undefined) return rightRes;

      if (op === '×') {
        value *= rightRes.value;
      } else {
        if (Math.abs(rightRes.value) < 1e-12) {
          return { ok: false, error: '0으로 나눌 수 없습니다.' };
        }
        value /= rightRes.value;
      }

      if (!Number.isFinite(value) || Math.abs(value) > 1e12) {
        return { ok: false, error: '계산 결과가 허용 범위를 초과했습니다.' };
      }
    }

    return { ok: true, value };
  }

  function parseAddSub(): EvalOutcome {
    const leftRes = parseTerm();
    if (!leftRes.ok || leftRes.value === undefined) return leftRes;
    let value = leftRes.value;

    while (peek() === '+' || peek() === '-') {
      const op = expr[pos];
      pos += 1;
      const rightRes = parseTerm();
      if (!rightRes.ok || rightRes.value === undefined) return rightRes;

      if (op === '+') {
        value += rightRes.value;
      } else {
        value -= rightRes.value;
      }
    }

    return { ok: true, value };
  }

  const finalRes = parseAddSub();
  if (!finalRes.ok) return finalRes;
  if (pos !== expr.length) {
    return { ok: false, error: '수식 구문이 올바르지 않습니다.' };
  }
  return finalRes;
}

export function validateEquation(input: string): EquationValidationResult {
  if (input.length !== EQUATION_LENGTH) {
    return {
      valid: false,
      error: `정확히 ${EQUATION_LENGTH}칸을 모두 입력해야 합니다. (현재 ${input.length}/${EQUATION_LENGTH}칸)`,
    };
  }

  for (let i = 0; i < input.length; i += 1) {
    if (!ALLOWED_SET.has(input[i])) {
      return {
        valid: false,
        error: `허용되지 않은 문자('${input[i]}')가 포함되어 있습니다.`,
      };
    }
  }

  if (isOperatorChar(input[0]) || isOperatorChar(input[input.length - 1])) {
    return {
      valid: false,
      error: '수식의 맨 앞이나 맨 뒤에는 연산자를 놓을 수 없습니다.',
    };
  }

  for (let i = 0; i < input.length - 1; i += 1) {
    if (isOperatorChar(input[i]) && isOperatorChar(input[i + 1])) {
      return {
        valid: false,
        error: `연산자('${input[i]}${input[i + 1]}')를 연속해서 입력할 수 없습니다.`,
      };
    }
  }

  if (!input.includes('=')) {
    return {
      valid: false,
      error: '등호(=)가 최소 1개 이상 포함되어야 합니다.',
    };
  }

  const sides = input.split('=');
  const sideValues: number[] = [];

  for (const side of sides) {
    const res = evaluateExpressionSide(side);
    if (!res.ok || res.value === undefined) {
      return { valid: false, error: res.error ?? '수식을 계산할 수 없습니다.' };
    }
    sideValues.push(res.value);
  }

  const baseline = sideValues[0];
  for (let i = 1; i < sideValues.length; i += 1) {
    if (Math.abs(baseline - sideValues[i]) >= 1e-9) {
      if (sides.length === 2) {
        return {
          valid: false,
          error: `좌변(${formatComputedValue(baseline)})과 우변(${formatComputedValue(sideValues[i])})이 다릅니다.`,
        };
      }
      return {
        valid: false,
        error: `1번 변(${formatComputedValue(baseline)})과 ${i + 1}번 변(${formatComputedValue(sideValues[i])})의 값이 다릅니다.`,
      };
    }
  }

  return { valid: true, sideValues };
}

/**
 * 엄격한 2-Pass 신호등 판정 알고리즘
 * Pass 1: 위치+문자 일치 -> 초록(#22C55E), 정답 문자 풀에서 차감
 * Pass 2: 비초록 칸을 왼쪽부터 검사 -> 풀에 남았으면 노랑(#EAB308) 후 차감, 아니면 빨강(#EF4444)
 */
export function evaluateGuess(guess: string, secret: string): SignalColor[] {
  const result: SignalColor[] = Array.from(
    { length: EQUATION_LENGTH },
    () => 'red'
  );
  const pool: Record<string, number> = {};

  for (let i = 0; i < EQUATION_LENGTH; i += 1) {
    const ch = secret[i];
    pool[ch] = (pool[ch] ?? 0) + 1;
  }

  // Pass 1: Exact position & character matches (Green)
  for (let i = 0; i < EQUATION_LENGTH; i += 1) {
    if (guess[i] === secret[i]) {
      result[i] = 'green';
      pool[guess[i]] -= 1;
    }
  }

  // Pass 2: Present elsewhere with remaining pool count (Yellow) else Absent (Red)
  for (let i = 0; i < EQUATION_LENGTH; i += 1) {
    if (result[i] === 'green') continue;
    const ch = guess[i];
    if ((pool[ch] ?? 0) > 0) {
      result[i] = 'yellow';
      pool[ch] -= 1;
    } else {
      result[i] = 'red';
    }
  }

  return result;
}

const SIGNAL_PRIORITY: Record<KeyColorState, number> = {
  unused: 0,
  red: 1,
  yellow: 2,
  green: 3,
};

export function computeKeypadStates(
  guesses: readonly GuessEntry[]
): Record<string, KeyColorState> {
  const states: Record<string, KeyColorState> = {};
  for (const ch of ALLOWED_CHARS) {
    states[ch] = 'unused';
  }

  for (const entry of guesses) {
    for (let i = 0; i < entry.guess.length; i += 1) {
      const ch = entry.guess[i];
      const nextColor = entry.signals[i];
      if (!nextColor) continue;
      if (SIGNAL_PRIORITY[nextColor] > SIGNAL_PRIORITY[states[ch] ?? 'unused']) {
        states[ch] = nextColor;
      }
    }
  }

  return states;
}

const VERIFIED_CURATED_EQUATIONS: readonly string[] = [
  '2^3+1=3×3',
  '100-25=75',
  '2×3=6=1+5',
  '2^4-7=3^2',
  '5^2-9=4^2',
  '3^3-9=2×9',
  '48÷6+7=15',
  '72÷8+6=15',
  '64÷8×3=24',
  '3^2+7=4×4',
  '2^5-8=4×6',
  '18+27=5×9',
  '9×6-14=40',
  '84÷7+8=20',
  '2^3×5=8×5',
  '4^2+9=5^2',
  '7×8-16=40',
  '36÷4+6=15',
  '12×3-6=30',
  '45÷5=9=3^2',
];

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function generateRandomEquation(
  rng: () => number = Math.random
): string {
  // Dynamically construct varied 9-char equations covering +, -, ×, ÷, ^, and double =
  for (let attempt = 0; attempt < 180; attempt += 1) {
    const mode = randInt(rng, 0, 5);
    let candidate = '';

    if (mode === 0) {
      // Exponentiation + addition/subtraction: e.g. 2^3+16=24 or 5^2-9=4^2
      const base = randInt(rng, 2, 6);
      const exp = base <= 3 ? randInt(rng, 2, 4) : 2;
      const p = Math.pow(base, exp);
      const add = rng() < 0.5;
      const c = randInt(rng, 1, 25);
      const rhs = add ? p + c : p - c;
      if (rhs >= 0) {
        candidate = `${base}^${exp}${add ? '+' : '-'}${c}=${rhs}`;
      }
    } else if (mode === 1) {
      // Division + add/sub/mul: e.g. 48÷6+7=15
      const b = randInt(rng, 2, 9);
      const q = randInt(rng, 2, 12);
      const a = b * q;
      const c = randInt(rng, 1, 15);
      const op = rng() < 0.5 ? '+' : '-';
      const rhs = op === '+' ? q + c : q - c;
      if (rhs >= 0) {
        candidate = `${a}÷${b}${op}${c}=${rhs}`;
      }
    } else if (mode === 2) {
      // Multiplication +/- number: e.g. 12×3-6=30
      const a = randInt(rng, 2, 15);
      const b = randInt(rng, 2, 9);
      const c = randInt(rng, 1, 20);
      const op = rng() < 0.5 ? '+' : '-';
      const rhs = op === '+' ? a * b + c : a * b - c;
      if (rhs >= 0) {
        candidate = `${a}×${b}${op}${c}=${rhs}`;
      }
    } else if (mode === 3) {
      // Two-term arithmetic: e.g. 100-25=75 or 34+58=92
      const add = rng() < 0.5;
      if (add) {
        const a = randInt(rng, 10, 89);
        const b = randInt(rng, 10, 89);
        candidate = `${a}+${b}=${a + b}`;
      } else {
        const a = randInt(rng, 30, 140);
        const b = randInt(rng, 10, a - 1);
        candidate = `${a}-${b}=${a - b}`;
      }
    } else if (mode === 4) {
      // Balanced both sides with ^ or ×: e.g. 2^3+1=3×3
      const a = randInt(rng, 2, 5);
      const b = a <= 3 ? randInt(rng, 2, 3) : 2;
      const d = randInt(rng, 2, 9);
      const e = randInt(rng, 2, 9);
      const diff = d * e - Math.pow(a, b);
      if (diff > 0 && diff <= 9) {
        candidate = `${a}^${b}+${diff}=${d}×${e}`;
      } else if (diff < 0 && Math.abs(diff) <= 9) {
        candidate = `${a}^${b}-${Math.abs(diff)}=${d}×${e}`;
      }
    } else {
      // Chained equality: e.g. 2×3=6=1+5
      const a = randInt(rng, 2, 4);
      const b = randInt(rng, 2, 4);
      const prod = a * b;
      if (prod >= 4 && prod <= 9) {
        const x = randInt(rng, 1, prod - 1);
        const y = prod - x;
        candidate = `${a}×${b}=${prod}=${x}+${y}`;
      }
    }

    if (
      candidate.length === EQUATION_LENGTH &&
      validateEquation(candidate).valid
    ) {
      return candidate;
    }
  }

  // Fallback from verified curated pool (guaranteed length 9 & valid)
  const validCurated = VERIFIED_CURATED_EQUATIONS.filter(
    (eq) => eq.length === EQUATION_LENGTH && validateEquation(eq).valid
  );
  return validCurated[Math.floor(rng() * validCurated.length)];
}
