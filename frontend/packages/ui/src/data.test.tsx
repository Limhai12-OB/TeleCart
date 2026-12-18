import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { DataTable, Dialog } from './data';

describe('DataTable', () => {
  it('has a caption, column headers and labelled cells for the stacked mobile layout', () => {
    render(
      <DataTable
        caption="Products"
        columns={[
          { key: 'name', header: 'Name', render: (r: { id: string; name: string }) => r.name },
          { key: 'qty', header: 'Available', numeric: true, render: () => 3 },
        ]}
        rows={[{ id: '1', name: 'Tea' }]}
        rowKey={(r) => r.id}
      />,
    );
    expect(screen.getByRole('table', { name: 'Products' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Available' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Tea' })).toHaveAttribute('data-label', 'Name');
  });

  it('shows the empty state instead of an empty table', () => {
    render(<DataTable caption="X" columns={[]} rows={[]} rowKey={() => ''} empty={<p>Nothing yet</p>} />);
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open ? (
        <Dialog
          title="Adjust stock"
          closeLabel="Close"
          onClose={() => setOpen(false)}
          footer={<button>Save</button>}
        >
          <input aria-label="Quantity" />
        </Dialog>
      ) : null}
    </>
  );
}

describe('Dialog', () => {
  it('is a labelled modal that focuses its first field, traps Tab, closes on Escape and restores focus', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Adjust stock' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByLabelText('Quantity')).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });
});
