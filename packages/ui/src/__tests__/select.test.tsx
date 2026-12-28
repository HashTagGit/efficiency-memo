import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Select } from '../select';

describe('Select', () => {
  it('associates label and renders options', () => {
    const onChange = vi.fn();
    render(
      <Select label="Range" value="7d" onChange={onChange}>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
      </Select>,
    );
    const select = screen.getByLabelText('Range');
    expect(select).toHaveValue('7d');
    fireEvent.change(select, { target: { value: '30d' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('links error message via aria-describedby and sets aria-invalid', () => {
    render(
      <Select label="Day" error="Invalid day">
        <option value="0">Monday</option>
      </Select>,
    );
    const select = screen.getByLabelText('Day');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    const errorEl = screen.getByText('Invalid day');
    expect(select.getAttribute('aria-describedby')).toBe(errorEl.id);
  });
});
