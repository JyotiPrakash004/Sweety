import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import ReadingForm from './ReadingForm';

describe('ReadingForm', () => {
  test('submits date, slot, and numeric value', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <ReadingForm
        initial={{ date: '2026-10-15', slot: 'morning_fasting', value: '' }}
        onSubmit={onSubmit}
        submitLabel="Add reading"
      />
    );

    await user.clear(screen.getByPlaceholderText(/e\.g\. 110/i));
    await user.type(screen.getByPlaceholderText(/e\.g\. 110/i), '140');
    await user.selectOptions(screen.getByLabelText(/time slot/i), 'after_lunch');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      date: '2026-10-15',
      slot: 'after_lunch',
      value: 140,
    });
  });

  test('shows API validation errors from onSubmit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new Error('Please enter a glucose value.'));

    render(
      <ReadingForm
        initial={{ date: '2026-10-15', slot: 'morning_fasting', value: '' }}
        onSubmit={onSubmit}
      />
    );

    await user.click(screen.getByRole('button', { name: /save reading/i }));

    expect(
      await screen.findByText('Please enter a glucose value.')
    ).toBeInTheDocument();
  });

  test('calls onCancel when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();

    render(
      <ReadingForm
        initial={{ date: '2026-10-15', slot: 'after_breakfast', value: 120 }}
        onSubmit={vi.fn()}
        onCancel={onCancel}
        submitLabel="Update reading"
      />
    );

    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
