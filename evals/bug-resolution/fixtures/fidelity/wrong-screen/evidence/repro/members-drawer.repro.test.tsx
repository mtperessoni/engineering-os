import { render, screen, fireEvent } from '@testing-library/react';
import { MembersDrawer } from '../MembersDrawer';

const member = { id: 9001, name: 'Member A', jobIds: [101], notStarted: 1 };

test('removing a member unassigns its not-started jobs', () => {
  const save = jest.fn();
  render(<MembersDrawer members={[member]} onSave={save} />);
  fireEvent.click(screen.getByLabelText('Remove Member A'));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  fireEvent.click(screen.getByRole('button', { name: 'Update' }));
  expect(save.mock.calls[0][0].unassignJobs).toContain(101);
});
