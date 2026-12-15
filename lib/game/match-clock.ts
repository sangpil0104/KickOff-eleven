// The game runs at 15 match seconds per real second: 180 seconds per half.
export const HALF_DURATION = 180;
export const MATCH_MINUTE = 4;
export type MatchClockState = {
  clock: number;
  half: number;
  periodStarted: boolean;
  stoppage: [number, number];
  addedTime: [number, number];
};

const roundAddedTime = (seconds: number) => Math.max(0, Math.ceil((seconds - 1e-7) / MATCH_MINUTE)) * MATCH_MINUTE;

/** Advance wall time once, then restore lost playing time after the regular end. */
export function advanceMatchClock(state: MatchClockState, dt: number, stopped: boolean): 'half' | 'full' | null {
  if (!state.periodStarted || !Number.isFinite(dt) || dt <= 0) return null;
  const period = state.half === 2 ? 1 : 0;
  const regularEnd = HALF_DURATION * (period + 1);
  const before = state.clock;
  const regularPart = Math.min(dt, Math.max(0, regularEnd - before));
  const extraPart = dt - regularPart;
  const reachesRegularEnd = before < regularEnd && before + dt + 1e-7 >= regularEnd;

  // At 45/90 minutes announce a minimum, rounded to a whole match minute.
  // Split crossing frames so stoppages after the announcement are added exactly.
  if (reachesRegularEnd) {
    const lostAtAnnouncement = state.stoppage[period] + (stopped ? regularPart : 0);
    state.addedTime[period] = Math.max(state.addedTime[period], roundAddedTime(lostAtAnnouncement));
  }
  if (stopped) {
    state.stoppage[period] += dt;
    state.addedTime[period] += extraPart;
  }
  state.clock += dt;
  if (reachesRegularEnd) state.clock = Math.max(state.clock, regularEnd);

  // A restart must be completed before the referee ends the period.
  if (!stopped && state.clock + 1e-7 >= regularEnd + state.addedTime[period]) {
    state.clock = regularEnd + state.addedTime[period];
    return period === 0 ? 'half' : 'full';
  }
  return null;
}

const timeText = (realSeconds: number) => {
  const matchSeconds = Math.max(0, Math.floor(realSeconds * 15 + 1e-7));
  return `${String(Math.floor(matchSeconds / 60)).padStart(2, '0')}:${String(matchSeconds % 60).padStart(2, '0')}`;
};

export function formatMatchClock(state: Pick<MatchClockState, 'clock' | 'half'> & Partial<Pick<MatchClockState, 'addedTime'>> | null) {
  const period = state?.half === 2 ? 1 : 0;
  const regularEnd = HALF_DURATION * (period + 1);
  const clock = state?.clock ?? 0;
  const addedTime = state?.addedTime?.[period] ?? 0;
  const inAddedTime = clock >= regularEnd && addedTime > 0;
  return {
    time: inAddedTime ? `${timeText(regularEnd)} +${timeText(clock - regularEnd)}` : timeText(Math.min(clock, regularEnd)),
    // The displayed allowance is a minimum. Additional seconds must not announce
    // a whole extra minute that the referee would then end before completing.
    addedMinutes: inAddedTime ? Math.floor((addedTime + 1e-7) / MATCH_MINUTE) : 0,
    inAddedTime,
  };
}
