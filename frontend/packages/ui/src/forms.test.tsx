import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CopyField, FileUpload, ImagePreview, Select, TextArea, TextField } from './components';
import { toneFor } from './status';

describe('shared form components (PROMPT-008.1)', () => {
  it('associates labels, hints and errors and marks required fields without changing the accessible name', () => {
    render(<TextField label="Store name" hint="Up to 80 characters" error="Enter a name" required />);
    const input = screen.getByLabelText('Store name');
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2);
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a name');
  });

  it('renders a native select with one drawn chevron and the shared control class', async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Currency"
        value="USD"
        onChange={onChange}
        options={[
          { value: 'USD', label: 'USD ($)' },
          { value: 'KHR', label: 'KHR (៛)' },
        ]}
      />,
    );
    const select = screen.getByLabelText('Currency');
    expect(select.tagName).toBe('SELECT');
    expect(select).toHaveClass('tc-input', 'tc-input--select');
    expect(document.querySelectorAll('.tc-input-icon')).toHaveLength(1);
    await userEvent.selectOptions(select, 'KHR');
    expect(onChange).toHaveBeenCalled();
  });

  it('labels text areas and optional fields', () => {
    render(<TextArea label="Reason" optionalLabel="optional" />);
    expect(screen.getByRole('textbox', { name: /Reason/ })).toHaveClass('tc-input--textarea');
    expect(screen.getByText('(optional)')).toBeInTheDocument();
  });

  it('keeps the file input keyboard-accessible and reports the chosen file', async () => {
    const onFile = vi.fn();
    render(
      <FileUpload
        label="Logo"
        accept="image/png"
        buttonLabel="Choose file"
        dropLabel="or drag a file here"
        onFile={onFile}
      />,
    );
    const input = document.querySelector('input[type=file]') as HTMLInputElement;
    expect(input).toHaveClass('tc-visually-hidden');
    expect(input).toHaveAccessibleName(/Logo/);
    const file = new File(['x'], 'logo.png', { type: 'image/png' });
    await userEvent.upload(input, file);
    expect(onFile).toHaveBeenCalledWith(file);
    fireEvent.drop(document.querySelector('.tc-upload__drop') as Element, {
      dataTransfer: { files: [file] },
    });
    expect(onFile).toHaveBeenCalledTimes(2);
  });

  it('shows images in fixed shapes and an empty state without an image', () => {
    const { rerender } = render(
      <ImagePreview src="/logo.png" alt="Logo" shape="square" emptyLabel="No image" />,
    );
    expect(screen.getByRole('img', { name: 'Logo' }).parentElement).toHaveClass('tc-preview--square');
    rerender(<ImagePreview src={null} alt="Banner" shape="wide" emptyLabel="No image" />);
    expect(screen.getByText('No image')).toBeInTheDocument();
  });

  it('shows a read-only copy field', () => {
    render(
      <CopyField
        label="Store link"
        value="https://t.me/bot?startapp=shop"
        copyLabel="Copy link"
        copiedLabel="Copied"
      />,
    );
    expect(screen.getByLabelText('Store link')).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('maps statuses to one tone everywhere', () => {
    expect(toneFor('PUBLISHED')).toBe('success');
    expect(toneFor('PENDING_REVIEW')).toBe('info');
    expect(toneFor('SUSPENDED')).toBe('danger');
    expect(toneFor('PAUSED')).toBe('warning');
    expect(toneFor('HIDDEN')).toBe('neutral');
    expect(toneFor('SOMETHING_NEW')).toBe('neutral');
  });
});
