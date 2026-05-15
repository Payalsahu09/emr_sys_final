import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Home, Briefcase, Calendar, Shield, Settings } from 'lucide-react';

type IconComponentType = React.ElementType<{ className?: string }>;
export interface InteractiveMenuItem {
  label: string;
  icon: IconComponentType;
}

export interface InteractiveMenuProps {
  items?: InteractiveMenuItem[];
  accentColor?: string;
}

const defaultItems: InteractiveMenuItem[] = [
    { label: 'home', icon: Home },
    { label: 'strategy', icon: Briefcase },
    { label: 'period', icon: Calendar },
    { label: 'security', icon: Shield },
    { label: 'settings', icon: Settings },
];

const defaultAccentColor = 'var(--primary)';

const InteractiveMenu: React.FC<InteractiveMenuProps> = ({ items, accentColor }) => {

  const finalItems = useMemo(() => {
     const isValid = items && Array.isArray(items) && items.length >= 2 && items.length <= 5;
     if (!isValid) {
        return defaultItems;
     }
     return items;
  }, [items]);

  const [activeIndex, setActiveIndex] = useState(0);

  const textRefs = useRef<(HTMLElement | null)[]>([]);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const setLineWidth = () => {
      const activeItemElement = itemRefs.current[activeIndex];
      const activeTextElement = textRefs.current[activeIndex];

      if (activeItemElement && activeTextElement) {
        const textWidth = activeTextElement.offsetWidth;
        activeItemElement.style.setProperty('--lineWidth', `${textWidth}px`);
      }
    };

    setLineWidth();

    window.addEventListener('resize', setLineWidth);
    return () => {
      window.removeEventListener('resize', setLineWidth);
    };
  }, [activeIndex, finalItems]);

  const handleItemClick = (index: number) => {
    // Ensure index is within bounds
    const safeIndex = Math.min(Math.max(0, index), finalItems.length - 1);
    setActiveIndex(safeIndex);
  };

  const navStyle = useMemo(() => {
      const activeColor = accentColor || defaultAccentColor;
      return { '--component-active-color': activeColor } as React.CSSProperties;
  }, [accentColor]); 

  return (
    <nav
      className="menu fixed bottom-0 left-0 right-0 z-50 min-h-16 px-4 py-2 flex justify-around items-center"
      role="navigation"
      style={{
        backgroundColor: 'var(--component-bg)',
        borderTop: '1px solid var(--component-shadow)',
        ...navStyle
      }}
    >
      {finalItems.map((item, index) => {
        const isActive = index === activeIndex;
        const isTextActive = isActive;


        const IconComponent = item.icon;

        return (
          <button
            key={item.label}
            className={`menu__item ${isActive ? 'active' : ''} flex items-center justify-center px-2 py-1 rounded-lg`}
            onClick={() => handleItemClick(index)}
            ref={(el) => { itemRefs.current[index] = el; }}
            style={{
              '--lineWidth': '0px',
              backgroundColor: isActive ? 'var(--component-active-bg)' : 'transparent'
            } as React.CSSProperties}
          >
            <div className="menu__icon">
              <IconComponent className={`icon h-5 w-5 ${isActive ? 'icon-bounce' : ''}`} style={{ color: isActive ? 'var(--component-active-color)' : 'var(--component-inactive-color)' }} />
            </div>
            <strong
              className={`menu__text text-sm ${isTextActive ? 'active' : ''}`}
              ref={(el) => { textRefs.current[index] = el; }}
              style={{
                opacity: isTextActive ? 1 : 0,
                transform: isTextActive ? 'translateY(-5px)' : 'translateY(0px)',
                transition: 'all 0.3s ease',
                marginLeft: isTextActive ? '8px' : '0',
                color: 'var(--component-active-color)',
              }}
            >
              {item.label}
            </strong>
          </button>
        );
      })}
    </nav>
  );
};

export {InteractiveMenu}