export type WpStage = 'entwurf' | 'genehmigt' | 'oeffentlich';

export const STAGE_LABELS: Record<WpStage, string> = {
  entwurf: 'Entwurf',
  genehmigt: 'Intern',
  oeffentlich: 'Öffentlich',
};

/**
 * The stage is a label. WordPress stores it but gives every sent plan to the same people, so no
 * text may promise that a stage hides a plan.
 */
export const STAGE_DESCRIPTION: Record<WpStage, string> = {
  entwurf: 'als „in Arbeit“ gekennzeichnet',
  genehmigt: 'als „für das Kollegium“ gekennzeichnet',
  oeffentlich: 'als „für alle“ gekennzeichnet',
};

/** Who gets a sent plan, whatever its stage. The only place for this text. */
export const PUBLISH_NOTICE = {
  title: 'Die Stufe ist nur eine Kennzeichnung. Für jeden gesendeten Plan gilt:',
  points: [
    'Alle Berechtigten sehen im Planer jeden gesendeten Stand.',
    'Wer einen Kalender-Link hat, erhält die gesendeten Termine.',
    'Ist das Schuljahr in WordPress aktiv, kann der Plan auf der Schulwebsite erscheinen.',
    'Notizen und Orte werden mitgesendet.',
  ],
};

export type StageAction = 'freigeben' | 'oeffentlich-schalten' | 'zurueck-zu-intern' | 'zurueck-zu-entwurf';

// Single source of truth for the stage machine — both nextStage and
// availableActions derive from this table.
const TRANSITIONS: Partial<Record<WpStage, Partial<Record<StageAction, WpStage>>>> = {
  entwurf:   { 'freigeben': 'genehmigt' },
  genehmigt: { 'oeffentlich-schalten': 'oeffentlich' },
};

/** Target stage for an action, or null if the action is invalid for this stage. */
export function nextStage(stage: WpStage, action: StageAction): WpStage | null {
  return TRANSITIONS[stage]?.[action] ?? null;
}

/** Stage-advancing actions offered for the current stage. */
export function availableActions(stage: WpStage): StageAction[] {
  return Object.keys(TRANSITIONS[stage] ?? {}) as StageAction[];
}

const ORDER: WpStage[] = ['entwurf', 'genehmigt', 'oeffentlich'];
const ACTION_GOAL: Record<StageAction, WpStage> = {
  'freigeben': 'genehmigt',
  'oeffentlich-schalten': 'oeffentlich',
  'zurueck-zu-intern': 'genehmigt',
  'zurueck-zu-entwurf': 'entwurf',
};
const LOWERING: StageAction[] = ['zurueck-zu-intern', 'zurueck-zu-entwurf'];

/** All stages that can be chosen when sending: the next higher one and every lower one. */
export function stageChoices(stage: WpStage): { action: StageAction; target: WpStage }[] {
  const lower = LOWERING.filter((action) => ORDER.indexOf(ACTION_GOAL[action]) < ORDER.indexOf(stage));
  return [...availableActions(stage), ...lower].map((action) => ({ action, target: ACTION_GOAL[action] }));
}

/** Stage to send for a chosen action. It moves the stage in its own direction only, whatever it is by now. */
export function stageToSend(current: WpStage, action?: StageAction): WpStage {
  if (!action) return current;
  const goal = ACTION_GOAL[action];
  const isHigher = ORDER.indexOf(goal) > ORDER.indexOf(current);
  return isHigher === LOWERING.includes(action) ? current : goal;
}
