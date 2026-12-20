import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Button, Checkbox, Select, TextArea, TextField } from './components';
import { Dialog } from './data';
import { useFocusReturn } from './useFocusReturn';

function Form({ invalid }: { invalid?: boolean }) {
  const [locked, setLocked] = useState(false);
  const keepFocus = useFocusReturn(locked);
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          keepFocus();
          setLocked(true);
        }}
      >
        <TextField label="Name" disabled={locked} />
        <TextField label="Number" disabled={locked} error={invalid ? 'Wrong' : undefined} />
        <Button type="submit" disabled={locked}>
          Save
        </Button>
      </form>
      <Button onClick={() => setLocked(false)}>Answer</Button>
    </>
  );
}

/** Sends the form from "Name". Browsers blur a control that becomes disabled; jsdom does not. */
function send() {
  const name = screen.getByLabelText('Name');
  name.focus();
  fireEvent.submit(name);
  expect(name).toBeDisabled();
  name.blur();
  expect(document.body).toHaveFocus();
}
const answer = () => fireEvent.click(screen.getByRole('button', { name: 'Answer' }));

describe('keyboard focus after a form was locked (R-2)', () => {
  it('returns to the field it was sent from', () => {
    render(<Form />);
    send();
    answer();
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it('goes to the first refused field', () => {
    render(<Form invalid />);
    send();
    answer();
    expect(screen.getByLabelText('Number')).toHaveFocus();
  });

  it('stays where the person moved it meanwhile', () => {
    render(<Form invalid />);
    send();
    screen.getByRole('button', { name: 'Answer' }).focus();
    answer();
    expect(screen.getByRole('button', { name: 'Answer' })).toHaveFocus();
  });
});

it('a disabled field ignores values written into it (R-1)', () => {
  const onChange = vi.fn();
  const options = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ];
  render(
    <>
      <TextField label="Text" value="old" disabled onChange={onChange} />
      <TextArea label="Long" value="old" disabled onChange={onChange} />
      <Select label="Choice" value="a" options={options} disabled onChange={onChange} />
      <Checkbox label="Agree" checked={false} disabled onChange={onChange} />
    </>,
  );
  fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'new' } });
  fireEvent.change(screen.getByLabelText('Long'), { target: { value: 'new' } });
  fireEvent.change(screen.getByLabelText('Choice'), { target: { value: 'b' } });
  // Without the attribute for a moment, as a script could do it.
  const box = screen.getByLabelText<HTMLInputElement>('Agree');
  box.disabled = false;
  fireEvent.click(box);
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Text')).toHaveValue('old');
});

it('the page scrolls again after two stacked dialogs closed in any order', () => {
  const dialog = (title: string) => (
    <Dialog key={title} title={title} closeLabel="Close" onClose={() => undefined}>
      {null}
    </Dialog>
  );
  const { rerender } = render(<>{[dialog('First'), dialog('Second')]}</>);
  expect(document.documentElement.style.overflow).toBe('hidden');
  rerender(<>{[dialog('Second')]}</>);
  expect(document.documentElement.style.overflow).toBe('hidden');
  rerender(<>{[]}</>);
  expect(document.documentElement.style.overflow).toBe('');
});
