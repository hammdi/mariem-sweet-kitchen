import { ReactNode, useEffect, useRef, useState } from 'react';
import { Box, SxProps, Theme } from '@mui/material';

/**
 * Apparition douce au défilement (fondu + léger glissement), une seule fois.
 * Sans IntersectionObserver ou avec « réduire les animations » : affiché tout de suite.
 */
export default function Reveal({
  children,
  delay = 0,
  sx,
  component = 'div',
}: {
  children: ReactNode;
  delay?: number;
  sx?: SxProps<Theme>;
  component?: React.ElementType;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Box
      ref={ref}
      component={component}
      className={shown ? 'sf-reveal sf-in' : 'sf-reveal'}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      sx={sx}
    >
      {children}
    </Box>
  );
}
