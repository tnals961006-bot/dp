export type SignalColor = 'green' | 'yellow' | 'red';

export type KeyColorState = SignalColor | 'unused';

export interface EquationValidationResult {
  valid: boolean;
  error?: string;
  sideValues?: number[];
}

export interface GuessEntry {
  guess: string;
  signals: SignalColor[];
  isSolved: boolean;
}

export type EquationSignalPhase =
  | 'options'
  | 'setup-p1'
  | 'setup-p2'
  | 'playing'
  | 'reveal-summary'
  | 'draw-summary'
  | 'finished';
