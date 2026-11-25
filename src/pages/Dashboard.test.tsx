import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Dashboard } from './Dashboard';

describe('Dashboard search', () => {
  it('focuses on the first keystroke and filters tools and category links as typing continues', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    const search = screen.getByRole('searchbox', { name: 'Search tools' });
    const categories = screen.getByRole('navigation', { name: 'Jump to category' });
    const mathLink = within(categories).getByRole('link', { name: /Math/ });
    const mathAnchor = mathLink.getAttribute('href');

    expect(search).not.toHaveFocus();
    await user.keyboard('R');
    expect(search).toHaveFocus();
    expect(search).toHaveValue('R');

    await user.keyboard('ULE OF THREE');
    expect(search).toHaveValue('RULE OF THREE');
    expect(within(screen.getByRole('region', { name: 'Math' })).getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Rule of three/ })).toBeInTheDocument();
    expect(within(categories).getAllByRole('link')).toEqual([mathLink]);
    expect(mathLink).toHaveAttribute('href', mathAnchor);
    expect(mathLink).toHaveTextContent('01');
    expect(screen.queryByRole('region', { name: 'Converters' })).not.toBeInTheDocument();
  });

  it('shows an empty state and restores the list when search is cleared', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    const search = screen.getByRole('searchbox', { name: 'Search tools' });

    await user.type(search, 'not-a-tool');
    expect(screen.getByRole('status')).toHaveTextContent('No tools found.');
    expect(screen.queryByRole('navigation', { name: 'Jump to category' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(screen.getByRole('navigation', { name: 'Jump to category' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Rule of three/ })).toBeInTheDocument();
  });

  it('leaves shortcuts and typing in another input alone', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><input aria-label="Other input" /><Dashboard /></MemoryRouter>);
    const search = screen.getByRole('searchbox', { name: 'Search tools' });

    await user.keyboard('{Control>}f{/Control}{Meta>}f{/Meta}{Alt>}f{/Alt}');
    expect(search).not.toHaveFocus();
    expect(search).toHaveValue('');

    const otherInput = screen.getByRole('textbox', { name: 'Other input' });
    await user.type(otherInput, 'test');
    expect(otherInput).toHaveFocus();
    expect(otherInput).toHaveValue('test');
    expect(search).toHaveValue('');
  });
});
