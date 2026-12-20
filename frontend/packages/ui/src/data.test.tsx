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

  it('marks how a column behaves on phones and keeps every header for wide screens', () => {
    render(
      <DataTable
        caption="Products"
        columns={[
          { key: 'name', header: 'Name', render: () => 'Tea' },
          { key: 'price', header: 'Price', compact: 'inline', render: () => '$4.50' },
          { key: 'actions', header: 'Actions', compact: 'actions', render: () => <button>Edit</button> },
        ]}
        rows={[{ id: '1' }]}
        rowKey={(r) => r.id}
      />,
    );
    expect(screen.getByRole('cell', { name: 'Tea' })).not.toHaveAttribute('data-compact');
    expect(screen.getByRole('cell', { name: '$4.50' })).toHaveAttribute('data-compact', 'inline');
    expect(screen.getByRole('cell', { name: 'Edit' })).toHaveAttribute('data-compact', 'actions');
    expect(screen.getAllByRole('columnheader')).toHaveLength(3);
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

  it('keeps Shift+Tab inside when the dialog itself has the focus (no fields)', async () => {
    render(
      <>
        <button>Behind</button>
        <Dialog
          title="Archive?"
          closeLabel="Close"
          onClose={() => undefined}
          footer={<button>Archive</button>}
        >
          <p>It cannot be shown again.</p>
        </Dialog>
      </>,
    );
    expect(screen.getByRole('dialog')).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Archive' })).toHaveFocus();
  });
});
