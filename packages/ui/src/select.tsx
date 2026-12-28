'use client';

import React, { forwardRef, useId } from 'react';

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      className = '',
      disabled,
      id: providedId,
      'aria-describedby': providedDescribedBy,
      'aria-invalid': providedInvalid,
      children,
      ...rest
    },
    ref,
  ) => {
    const generatedId = useId();
    const selectId = providedId ?? generatedId;
    const errorId = error ? `${selectId}-error` : undefined;
    const describedBy =
      [providedDescribedBy, errorId].filter(Boolean).join(' ') || undefined;

    const selectClasses = [
      'w-full px-3 py-2 rounded-lg border bg-surface text-foreground',
      'transition-colors',
      'focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent',
      'disabled:opacity-50 disabled:cursor-not-allowed',
      error ? 'border-danger focus:ring-danger' : 'border-control-border',
      className,
    ].join(' ');

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-sm font-medium text-foreground mb-1.5"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={selectClasses}
          disabled={disabled}
          aria-invalid={providedInvalid ?? (error ? true : undefined)}
          aria-describedby={describedBy}
          data-testid="select"
          {...rest}
        >
          {children}
        </select>
        {error && (
          <p id={errorId} className="mt-1.5 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    );
  },
);

Select.displayName = 'Select';
