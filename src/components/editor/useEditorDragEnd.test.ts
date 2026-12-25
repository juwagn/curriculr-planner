import { beforeEach, describe, expect, it } from 'vitest';
import type { DragEndEvent } from '@dnd-kit/core';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { useHistoryStore } from '@/stores/history';
import { useUiStore } from '@/stores/ui';
import { handleEditorDragEnd } from './useEditorDragEnd';

function annotationDrag(annotationId: string, weekStart: string): DragEndEvent {
  return {
    active: { id: `annotation:${annotationId}`, data: { current: { type: 'annotation', annotationId } } },
    over: { id: `annotation-cell:${weekStart}`, data: { current: { type: 'annotation-cell', weekStart } } }
  } as unknown as DragEndEvent;
}

function annotationCardDrag(annotationId: string, beforeId: string, weekStart: string): DragEndEvent {
  return {
    active: { id: `annotation:${annotationId}`, data: { current: { type: 'annotation', annotationId } } },
    over: { id: `annotation-card:${beforeId}`, data: { current: { type: 'annotation-card', annotationId: beforeId, weekStart } } }
  } as unknown as DragEndEvent;
}

describe('handleEditorDragEnd annotation drops', () => {
  beforeEach(() => {
    const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    usePlannerStore.setState({ doc });
  });

  it('moves exactly the dragged annotation to the target week', () => {
    const id = usePlannerStore.getState().addAnnotation('2026-11-23', 'TaTü');
    handleEditorDragEnd(annotationDrag(id, '2026-11-30'));
    expect(usePlannerStore.getState().doc?.annotations).toMatchObject([{ id, weekStart: '2026-11-30', text: 'TaTü' }]);
  });

  it('reorders a note before another card in the same week', () => {
    const first = usePlannerStore.getState().addAnnotation('2026-11-23', 'Erste');
    const second = usePlannerStore.getState().addAnnotation('2026-11-23', 'Zweite');
    const third = usePlannerStore.getState().addAnnotation('2026-11-23', 'Dritte');
    handleEditorDragEnd(annotationCardDrag(third, first, '2026-11-23'));
    const notes = usePlannerStore.getState().doc!.annotations
      .filter((annotation) => annotation.weekStart === '2026-11-23')
      .sort((left, right) => left.order - right.order);
    expect(notes.map((annotation) => annotation.id)).toEqual([third, first, second]);
  });

  it('inserts a cross-week drop before the target card and normalizes the source', () => {
    const first = usePlannerStore.getState().addAnnotation('2026-11-23', 'Erste');
    const moving = usePlannerStore.getState().addAnnotation('2026-11-23', 'Verschieben');
    const target = usePlannerStore.getState().addAnnotation('2026-11-30', 'Ziel');
    handleEditorDragEnd(annotationCardDrag(moving, target, '2026-11-30'));
    const doc = usePlannerStore.getState().doc!;
    const source = doc.annotations.filter((annotation) => annotation.weekStart === '2026-11-23').sort((left, right) => left.order - right.order);
    const destination = doc.annotations.filter((annotation) => annotation.weekStart === '2026-11-30').sort((left, right) => left.order - right.order);
    expect(source.map((annotation) => [annotation.id, annotation.order])).toEqual([[first, 0]]);
    expect(destination.map((annotation) => annotation.id)).toEqual([moving, target]);
    expect(destination.map((annotation) => annotation.order)).toEqual([0, 1]);
  });
});

describe('handleEditorDragEnd template drops', () => {
  it('opens a draft instead of creating the event right away', () => {
    const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.templates = [{ id: 't1', name: 'Konferenz', categoryId: doc.categories[0].id, allDay: true, defaultGroups: [] }];
    usePlannerStore.setState({ doc });
    useHistoryStore.getState().reset();
    handleEditorDragEnd({
      active: { id: 'template:t1', data: { current: { type: 'template', templateId: 't1' } } },
      over: { id: 'cell:2026-09-15', data: { current: { type: 'cell', iso: '2026-09-15' } } }
    } as unknown as DragEndEvent);
    expect(usePlannerStore.getState().doc!.events).toEqual([]);
    expect(useHistoryStore.getState().depth()).toBe(0);
    expect(useUiStore.getState().eventModalState).toMatchObject({ mode: 'create', presetDate: '2026-09-15', draft: { title: 'Konferenz' } });
  });
});

describe('handleEditorDragEnd event moves', () => {
  const setup = (start: string, end: string) => {
    const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.events = [{ id: 'e1', title: 'Fahrt', start, end, allDay: true, categoryId: doc.categories[0].id, groups: [] }];
    usePlannerStore.setState({ doc });
    useHistoryStore.getState().reset();
  };
  const drop = (segmentDate: string, target: string, cellDate = segmentDate) =>
    handleEditorDragEnd({
      active: { id: `event:e1:${segmentDate}`, data: { current: { type: 'event', eventId: 'e1', segmentDate, cellDate } } },
      over: { id: `cell:${target}`, data: { current: { type: 'cell', iso: target } } }
    } as unknown as DragEndEvent);
  const event = () => usePlannerStore.getState().doc!.events[0];

  it.each([
    ['2026-08-27', '2026-08-27', '2026-08-25', '2026-08-27'],
    ['2026-08-25', '2026-09-01', '2026-09-01', '2026-09-03'],
    ['2026-08-27', '2026-08-28', '2026-08-26', '2026-08-28'],
    ['2026-08-26', '2026-08-25', '2026-08-24', '2026-08-26']
  ])('segment %s dropped on %s moves the event to %s–%s', (segment, target, start, end) => {
    setup('2026-08-25', '2026-08-27');
    drop(segment, target);
    expect(event()).toMatchObject({ start, end });
  });

  it('keeps a Sunday event when it is dropped on its own weekend cell', () => {
    setup('2026-08-30', '2026-08-30');
    drop('2026-08-30', '2026-08-29', '2026-08-29');
    expect(event().start).toBe('2026-08-30');
    expect(useHistoryStore.getState().depth()).toBe(0);
    drop('2026-08-30', '2026-08-31', '2026-08-29');
    expect(event().start).toBe('2026-08-31');
  });

  it('keeps Sunday a Sunday between weekend cells', () => {
    setup('2026-08-30', '2026-08-30');
    drop('2026-08-30', '2026-09-05', '2026-08-29');
    expect(event()).toMatchObject({ start: '2026-09-06', end: '2026-09-06' });
  });

  it('does not shorten a weekend event resized within its own cell', () => {
    setup('2026-08-29', '2026-08-30');
    const resize = (target: string) => handleEditorDragEnd({
      active: { id: 'resize:e1:2026-08-29', data: { current: { type: 'resize-end', eventId: 'e1', cellDate: '2026-08-29' } } },
      over: { id: `cell:${target}`, data: { current: { type: 'cell', iso: target } } }
    } as unknown as DragEndEvent);
    resize('2026-08-29');
    expect(event().end).toBe('2026-08-30');
    resize('2026-09-01');
    expect(event().end).toBe('2026-09-01');
  });
});
