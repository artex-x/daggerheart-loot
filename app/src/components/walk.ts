/** The walk over the records a page draws, as the pane and the record dialog read it. */
export interface Walk {
  /** The shown record's place, counted from 1; 0 while the rows do not hold it. */
  at: number;
  total: number;
  prev: boolean;
  next: boolean;
  go: (by: 1 | -1) => void;
}
