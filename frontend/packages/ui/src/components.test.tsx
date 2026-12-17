import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, ErrorMessage, LoadingIndicator, StatusBadge, TextField } from './components';

describe('ui components', () => {
  it('button is keyboard operable and disabled while loading', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-busy', 'true');
  });

  it('text field links its label, hint and error accessibly', () => {
    render(<TextField label="Store name" hint="Shown to customers" error="Required" />);
    const input = screen.getByLabelText('Store name');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Shown to customers Required');
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
  });

  it('status badge carries text, not only color', () => {
    render(<StatusBadge tone="success">Connected</StatusBadge>);
    expect(screen.getByText('Connected')).toBeInTheDocument();
  });

  it('loading indicator and error message use live regions', () => {
    render(
      <>
        <LoadingIndicator label="Loading" />
        <ErrorMessage title="Something went wrong" reference="Reference: abc" />
      </>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.getByRole('alert')).toHaveTextContent('Reference: abc');
  });
});
