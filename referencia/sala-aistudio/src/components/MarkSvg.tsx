import { Player } from '../game/types';

interface MarkSvgProps {
  player: Player;
  animate?: boolean;
  ghost?: boolean;
  strokeWidth?: number;
  className?: string;
}

export function MarkSvg({
  player,
  animate = false,
  ghost = false,
  strokeWidth = 9.5,
  className = 'w-[72%] h-[72%]',
}: MarkSvgProps) {
  if (player === 'X') {
    return (
      <svg
        viewBox="0 0 100 100"
        fill="none"
        className={`${className} ${ghost ? 'opacity-30' : ''} text-[#2563EB] dark:text-[#60A5FA] overflow-visible`}
        aria-hidden="true"
      >
        <line
          x1="22"
          y1="22"
          x2="78"
          y2="78"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          pathLength={100}
          className={animate ? 'anim-stroke-x1' : ''}
        />
        <line
          x1="78"
          y1="22"
          x2="22"
          y2="78"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          pathLength={100}
          className={animate ? 'anim-stroke-x2' : ''}
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      className={`${className} ${ghost ? 'opacity-30' : ''} text-[#E11D48] dark:text-[#FB7185] overflow-visible`}
      aria-hidden="true"
    >
      <circle
        cx="50"
        cy="50"
        r="29"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        pathLength={185}
        className={animate ? 'anim-stroke-o' : ''}
      />
    </svg>
  );
}
