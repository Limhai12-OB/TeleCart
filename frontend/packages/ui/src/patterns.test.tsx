import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Package } from 'lucide-react';
import { useState } from 'react';
import {
  AuthLayout,
  Button,
  EmptyState,
  FormActions,
  PageHeader,
  SegmentedControl,
  TextField,
} from './components';
import { OfflineBanner, Toast } from './feedback';
import { ChipGroup, SearchField } from './filters';
import { Disclosure, List, ListRow, ListSkeleton } from './lists';

describe('lists', () => {
  it('renders a row with a link supplied by the app and separate trailing controls', async () => {
    const onEdit = vi.fn();
    render(
      <List label="Products">
        <ListRow
          title="Silk scarf"
          meta="$9.50 · 25 in stock"
          image={{ src: '/scarf.png' }}
          trailing={<Button onClick={onEdit}>Edit</Button>}
          renderLink={({ className, children }) => (
            <a href="/products/1" className={className}>
              {children}
            </a>
          )}
        />
        <ListRow title="Not linked" icon={Package} tone="warning" />
      </List>,
    );
    const rows = within(screen.getByRole('list', { name: 'Products' })).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Silk scarf' })).toHaveAttribute('href', '/products/1');
    expect(rows[0]?.querySelector('img')).toHaveAttribute('alt', '');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    // Only linked rows show the chevron.
    expect(rows[0]?.querySelector('.tc-list-row__chevron')).not.toBeNull();
    expect(rows[1]?.querySelector('.tc-list-row__chevron')).toBeNull();
    expect(rows[1]?.querySelector('.tc-list-row__icon')).toHaveAttribute('aria-hidden', 'true');
  });

  it('announces loading once and hides the placeholder rows', () => {
    render(<ListSkeleton label="Loading products" rows={4} />);
    expect(screen.getByRole('status')).toHaveTextContent(/^Loading products$/);
    expect(document.querySelectorAll('.tc-list-row[aria-hidden="true"]')).toHaveLength(4);
  });
});

describe('Disclosure', () => {
  it('toggles with the keyboard and keeps typed values', async () => {
    render(
      <Disclosure label="More details" preview={['Description', 'Category']}>
        <TextField label="Description" />
      </Disclosure>,
    );
    const button = screen.getByRole('button', { name: 'More details' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAccessibleDescription('Description · Category');
    expect(screen.queryByRole('textbox')).toBeNull();
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), 'Soft cotton');
    button.focus();
    await userEvent.keyboard(' ');
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.keyboard(' ');
    expect(screen.getByRole('textbox')).toHaveValue('Soft cotton');
  });

  it('opens when a field inside has an error', () => {
    const view = (bad: boolean) => (
      <Disclosure label="More details" forceOpen={bad}>
        <TextField label="Product code" error={bad ? 'Already used' : undefined} />
      </Disclosure>
    );
    const { rerender } = render(view(false));
    expect(screen.queryByRole('textbox')).toBeNull();
    rerender(view(true));
    expect(screen.getByRole('textbox', { name: 'Product code' })).toBeVisible();
  });
});

describe('filters', () => {
  function Search({ showLabel }: { showLabel?: boolean }) {
    const [value, setValue] = useState('');
    return (
      <SearchField
        label="Search products"
        clearLabel="Clear search"
        value={value}
        onChange={setValue}
        showLabel={showLabel}
      />
    );
  }

  it('search is named by its label, clears and keeps the focus', async () => {
    render(<Search />);
    const input = screen.getByRole('searchbox', { name: 'Search products' });
    expect(input).toHaveAttribute('placeholder', 'Search products');
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    await userEvent.type(input, 'scarf');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
  });

  it('search can show its label instead of a placeholder', () => {
    render(<Search showLabel />);
    expect(screen.getByText('Search products')).toHaveClass('tc-field__label');
    expect(screen.getByRole('searchbox')).not.toHaveAttribute('placeholder');
  });

  it('chips report the pressed filter and work from the keyboard', async () => {
    const onChange = vi.fn();
    render(
      <ChipGroup
        label="Status"
        value="all"
        onChange={onChange}
        options={[
          { value: 'all', label: 'All' },
          { value: 'low', label: 'Low', count: 3 },
        ]}
      />,
    );
    expect(screen.getByRole('group', { name: 'Status' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    const low = screen.getByRole('button', { name: /Low\s*3/ });
    expect(low).toHaveAttribute('aria-pressed', 'false');
    low.focus();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('low');
  });

  it('segmented control is a named radio group, arrow keys move the choice', async () => {
    function Segments() {
      const [value, setValue] = useState<'yes' | 'no'>('no');
      return (
        <SegmentedControl
          label="Does it have options?"
          value={value}
          onChange={setValue}
          options={[
            { value: 'no', label: 'No' },
            { value: 'yes', label: 'Yes' },
          ]}
        />
      );
    }
    render(<Segments />);
    expect(screen.getByRole('group', { name: 'Does it have options?' })).toBeInTheDocument();
    const no = screen.getByRole('radio', { name: 'No' });
    expect(no).toBeChecked();
    await userEvent.click(no);
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Yes' })).toBeChecked();
  });
});

describe('feedback', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const toast = (message: string | null, onDismiss: () => void, duration?: number) => (
    <Toast message={message} dismissLabel="Dismiss" onDismiss={onDismiss} duration={duration} />
  );

  it('toast speaks through a live region that exists before the message', () => {
    const { rerender } = render(toast(null, vi.fn()));
    const region = screen.getByRole('status');
    expect(region).toBeEmptyDOMElement();
    rerender(toast('Stock saved', vi.fn()));
    expect(screen.getByRole('status')).toBe(region);
    expect(region).toHaveTextContent('Stock saved');
  });

  it('toast stays at least two seconds and waits while hovered', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(toast('Saved', onDismiss, 100));
    act(() => vi.advanceTimersByTime(1900));
    expect(onDismiss).not.toHaveBeenCalled();
    const body = screen.getByText('Saved').parentElement as HTMLElement;
    fireEvent.pointerEnter(body);
    act(() => vi.advanceTimersByTime(10_000));
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.pointerLeave(body);
    act(() => vi.advanceTimersByTime(2000));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('toast offers an action and can be dismissed', async () => {
    const onClick = vi.fn();
    const onDismiss = vi.fn();
    render(
      <Toast
        message="Product hidden"
        dismissLabel="Dismiss"
        onDismiss={onDismiss}
        action={{ label: 'Undo', onClick }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('offline banner follows the connection', () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    render(<OfflineBanner title="No connection" />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    online.mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event('offline')));
    expect(screen.getByRole('status')).toHaveTextContent('No connection');
    online.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});

describe('page structure', () => {
  it.each([1, 2, 3] as const)('empty state uses heading level %i', (headingLevel) => {
    render(<EmptyState title="No products yet" headingLevel={headingLevel} action={<Button>Add</Button>} />);
    expect(screen.getByRole('heading', { name: 'No products yet', level: headingLevel })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('page header puts its action beside the only h1', () => {
    render(<PageHeader title="Products" actions={<Button>Add product</Button>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Products' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add product' })).toBeInTheDocument();
  });

  it('sign-in layout puts all content in landmarks (AUD-20)', () => {
    render(
      <AuthLayout
        brand={<b>TeleCart</b>}
        panel={<p>Panel text</p>}
        top={<button type="button">Language</button>}
      >
        <h1>Sign in</h1>
      </AuthLayout>,
    );
    expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Language' })).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(within(screen.getByRole('complementary')).getByText('Panel text')).toBeInTheDocument();
  });

  it('sticky form actions announce why they are shown', () => {
    const { rerender } = render(
      <FormActions sticky>
        <Button>Save</Button>
      </FormActions>,
    );
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    expect(status.parentElement).toHaveClass('tc-form-actions--sticky');
    rerender(
      <FormActions sticky note="Unsaved changes">
        <Button>Save</Button>
      </FormActions>,
    );
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Unsaved changes');
  });

  it('plain form actions stay a simple row', () => {
    render(
      <FormActions>
        <Button variant="destructive">Archive permanently</Button>
      </FormActions>,
    );
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button')).toHaveClass('tc-button--destructive');
  });
});
