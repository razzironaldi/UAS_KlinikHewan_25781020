export const transitions = {
  spring: { type: 'spring', stiffness: 360, damping: 28 },
  springGentle: { type: 'spring', stiffness: 280, damping: 26 },
  snappy: { type: 'tween', duration: 0.16, ease: [0.23, 1, 0.32, 1] },
  smooth: { type: 'tween', duration: 0.24, ease: [0.23, 1, 0.32, 1] },
};

export const listContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.04,
    },
  },
};

export const listItemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: transitions.spring,
  },
  exit: {
    opacity: 0,
    x: 18,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

export const modalBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.18 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

export const modalPanelVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  visible: { opacity: 1, y: 0, scale: 1, transition: transitions.spring },
  exit: { opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.14 } },
};

export const drawerPanelVariants = {
  hidden: { opacity: 0, x: 40 },
  visible: { opacity: 1, x: 0, transition: transitions.spring },
  exit: { opacity: 0, x: 40, transition: { duration: 0.16 } },
};
