import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PhoneInput from './PhoneInput';
import { DEFAULT_COUNTRY_CODE } from '../../lib/phone';

function Harness() {
  const [code, setCode] = useState(DEFAULT_COUNTRY_CODE);
  const [digits, setDigits] = useState('');
  return (
    <>
      <PhoneInput
        id="phone"
        countryCode={code}
        number={digits}
        onCountryCodeChange={setCode}
        onNumberChange={setDigits}
      />
      <output data-testid="digits">{digits}</output>
    </>
  );
}

const numberField = () => document.getElementById('phone') as HTMLInputElement;

describe('PhoneInput', () => {
  it('starts at +90 and shows the number grouped, keeping only its digits', () => {
    render(<Harness />);
    expect(screen.getByDisplayValue('+90')).toBeInTheDocument();
    fireEvent.change(numberField(), { target: { value: '5465566110', selectionStart: 10 } });
    expect(numberField().value).toBe('546 556 61 10');
    expect(screen.getByTestId('digits').textContent).toBe('5465566110');
  });

  it('ignores letters and spaces, drops a leading 0, stops at 10 digits', () => {
    render(<Harness />);
    fireEvent.change(numberField(), { target: { value: '0546 a556 61 10 99' } });
    expect(numberField().value).toBe('546 556 61 10');
  });

  it('lets the country code change, digits only', () => {
    render(<Harness />);
    const code = screen.getByDisplayValue('+90');
    fireEvent.change(code, { target: { value: '+4x4' } });
    expect((code as HTMLInputElement).value).toBe('+44');
  });
});
