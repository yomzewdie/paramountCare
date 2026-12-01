import { render, fireEvent, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';
import { LICENSE_TYPE_OPTIONS } from '@pcs/shared';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SelectField } from '../SelectField';

// Regression for real-device UAT (Build 9): choosing a License / Certification
// Type scrolled the form back to "Total Years of Professional Experience".
// That decimal-pad field (no Return key) stayed focused under the picker; iOS
// restores the previous first responder when a Modal closes, so the keyboard
// re-opened and Screen scrolled to the focused field. The picker must release
// focus before it opens.
describe('SelectField', () => {
  afterEach(() => jest.restoreAllMocks());

  function renderField(value = '', onValueChange = jest.fn()) {
    render(
      <ThemeProvider>
        <SelectField label="License / Certification Type" required options={LICENSE_TYPE_OPTIONS} value={value} onValueChange={onValueChange} />
      </ThemeProvider>,
    );
    return onValueChange;
  }

  it('dismisses the keyboard (blurring any focused field) before opening the sheet', () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    renderField();
    fireEvent.press(screen.getByRole('button', { name: 'License / Certification Type, required' }));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it.each(LICENSE_TYPE_OPTIONS.map((o) => [o.label, o.value]))('selects %s and reports its value', (label, value) => {
    const onValueChange = renderField();
    fireEvent.press(screen.getByRole('button', { name: 'License / Certification Type, required' }));
    fireEvent.press(screen.getByRole('button', { name: label }));
    expect(onValueChange).toHaveBeenCalledWith(value);
  });

  it('shows the selected label', () => {
    const first = LICENSE_TYPE_OPTIONS[0];
    renderField(first.value);
    expect(screen.getByRole('button', { name: 'License / Certification Type, required' }).props.accessibilityValue).toEqual({ text: first.label });
  });
});
