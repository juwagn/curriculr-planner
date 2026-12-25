import { describe, it, expect } from 'vitest';
import { nextStage, availableActions, stageChoices, stageToSend, PUBLISH_NOTICE, STAGE_DESCRIPTION, STAGE_LABELS } from './wp-stage';

describe('wp-stage', () => {
  it('labels all three stages in German', () => {
    expect(STAGE_LABELS.entwurf).toBe('Entwurf');
    expect(STAGE_LABELS.genehmigt).toBe('Intern');
    expect(STAGE_LABELS.oeffentlich).toBe('Öffentlich');
  });
  it('freigeben moves entwurf -> genehmigt only', () => {
    expect(nextStage('entwurf', 'freigeben')).toBe('genehmigt');
    expect(nextStage('genehmigt', 'freigeben')).toBeNull();
    expect(nextStage('oeffentlich', 'freigeben')).toBeNull();
  });
  it('oeffentlich-schalten moves genehmigt -> oeffentlich only', () => {
    expect(nextStage('genehmigt', 'oeffentlich-schalten')).toBe('oeffentlich');
    expect(nextStage('entwurf', 'oeffentlich-schalten')).toBeNull();
  });
  it('exposes the available action per stage', () => {
    expect(availableActions('entwurf')).toEqual(['freigeben']);
    expect(availableActions('genehmigt')).toEqual(['oeffentlich-schalten']);
    expect(availableActions('oeffentlich')).toEqual([]);
  });
});

describe('stageToSend', () => {
  it('keeps the stage without an action', () => {
    expect(stageToSend('genehmigt')).toBe('genehmigt');
  });
  it('raises the stage to what was chosen, even if WordPress went back a step', () => {
    expect(stageToSend('entwurf', 'freigeben')).toBe('genehmigt');
    expect(stageToSend('entwurf', 'oeffentlich-schalten')).toBe('oeffentlich');
  });
  it('never lowers the stage someone else raised meanwhile', () => {
    expect(stageToSend('oeffentlich', 'freigeben')).toBe('oeffentlich');
  });
});

describe('going back to a lower stage', () => {
  it('offers every lower stage besides the next higher one', () => {
    expect(stageChoices('entwurf').map((c) => c.target)).toEqual(['genehmigt']);
    expect(stageChoices('genehmigt').map((c) => c.target)).toEqual(['oeffentlich', 'entwurf']);
    expect(stageChoices('oeffentlich').map((c) => c.target)).toEqual(['genehmigt', 'entwurf']);
  });
  it('sends the lower stage and never raises it', () => {
    expect(stageToSend('oeffentlich', 'zurueck-zu-intern')).toBe('genehmigt');
    expect(stageToSend('oeffentlich', 'zurueck-zu-entwurf')).toBe('entwurf');
    expect(stageToSend('entwurf', 'zurueck-zu-intern')).toBe('entwurf');
  });
});

describe('texts', () => {
  it('no stage promises who can see the plan', () => {
    expect(Object.values(STAGE_DESCRIPTION).join(' ')).not.toMatch(/sichtbar|sieht|erscheint|nur für/i);
  });
});

it('says without condition that a sent plan can appear on the website', () => {
  expect(PUBLISH_NOTICE.points).toContain('Der Plan kann auf der Schulwebsite erscheinen.');
});
