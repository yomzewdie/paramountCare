import { parsePcsFormsActivation, type PcsFormsActivation } from '@pcs/shared';

/** PCS Forms activation for this Worker's environment (see shared forms.ts). */
export function pcsFormsActivation(env: { PCS_FORMS_ENABLED?: string; PCS_FORMS_ACTIVE_FORMS?: string; PCS_FORMS_SPECIALTY_ENABLED?: string; ENVIRONMENT?: string }): PcsFormsActivation {
  // The synthetic test forms can only ever be active in the test environment.
  return parsePcsFormsActivation(env.PCS_FORMS_ENABLED, env.PCS_FORMS_ACTIVE_FORMS, {
    includeTestForms: env.ENVIRONMENT === 'test',
    specialtyEnabledVar: env.PCS_FORMS_SPECIALTY_ENABLED,
  });
}
