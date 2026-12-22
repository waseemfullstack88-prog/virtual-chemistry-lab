export const NOTEBOOK_STUDENT_NAME_KEY = 'vcl_notebook_student_name_v1';
export const NOTEBOOK_UPDATED_EVENT = 'vcl:notebook-updated';

export function createNotebookEntryFromLab(payload) {
  return {
    id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    title: '',
    saltName: payload.saltName,
    formula: payload.formula,
    metalIon: payload.metalIon,
    flameColorName: payload.flameColorName,
    flameHex: payload.flameHex,
    gasFlow: payload.gasFlow,
    airFlow: payload.airFlow,
    flameSize: payload.flameSize,
    flameType: payload.flameType,
    observationNotes: '',
    hypothesis: '',
    conclusion: '',
    diagramDataUrl: '',
  };
}
