import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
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

  it('opens the first visible tool on Enter only when the search has matches', async () => {
    const user = userEvent.setup();

    function ToolRoute() {
      return <h1>{useLocation().pathname}</h1>;
    }

    render(
      <MemoryRouter basename="/dev-tools" initialEntries={['/dev-tools/']}>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path=":toolId" element={<ToolRoute />} />
        </Routes>
      </MemoryRouter>,
    );
    const search = screen.getByRole('searchbox', { name: 'Search tools' });

    await user.click(search);
    await user.keyboard('{Enter}');
    expect(search).toHaveFocus();

    await user.type(search, 'not-a-tool{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('No tools found.');

    await user.clear(search);
    await user.type(search, 'QR code');
    const results = screen.getAllByRole('link', { name: /^QR code/ });
    expect(results.length).toBeGreaterThan(1);
    const firstToolPath = results[0].getAttribute('href')?.replace('/dev-tools', '');

    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { name: firstToolPath })).toBeInTheDocument();
    expect(search).not.toBeInTheDocument();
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
