import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WebsiteIcon } from '@/components/WebsiteIcon';
import { renderPlain } from '@/test-utils';

describe('WebsiteIcon', () => {
  it('renders initials when there is no image', () => {
    const { container } = renderPlain(
      <WebsiteIcon
        icon={{ kind: 'letter', letter: 'YM', background: 'iris', foreground: '#fff' }}
        name="YouTube Music"
      />,
    );
    expect(container.textContent).toBe('YM');
    expect(container.querySelector('img')).toBeNull();
  });

  it('renders an <img> with no-referrer for a remote favicon', () => {
    const { container } = renderPlain(
      <WebsiteIcon
        icon={{ kind: 'favicon', src: 'https://example.com/favicon.ico', background: 'azure', foreground: '#fff' }}
        name="Example"
      />,
    );
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute('src', 'https://example.com/favicon.ico');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(img).toHaveAttribute('loading', 'lazy');
  });

  it('falls back to initials when the image fails to load', () => {
    const { container } = renderPlain(
      <WebsiteIcon
        icon={{ kind: 'favicon', src: 'https://broken.example/favicon.ico', background: 'azure', foreground: '#fff' }}
        name="Broken"
      />,
    );
    const img = container.querySelector('img')!;
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  it('renders an emoji icon', () => {
    const { container } = renderPlain(
      <WebsiteIcon icon={{ kind: 'emoji', emoji: '🎧', background: 'mint', foreground: '#000' }} name="Music" />,
    );
    expect(container.textContent).toBe('🎧');
  });

  it('ignores a dangerous data URL and shows initials instead', () => {
    const { container } = renderPlain(
      <WebsiteIcon
        icon={{ kind: 'upload', src: 'data:text/html;base64,PHNjcmlwdD4=', background: 'rose', foreground: '#fff' }}
        name="Danger"
      />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('D');
  });
});
