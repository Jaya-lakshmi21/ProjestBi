import { Squircle } from '@squircle-js/react';
import React, { useState, useEffect, useRef } from 'react';
import SplitSlideshow from '@/components/LoginSlider/SplitSlideshow';

export interface CarouselSlide {
  title: string;
  img: string;
  description?: string;
}

export type TransitionEffect =
  | 'fade' // Fade in/out
  | 'slide' // Slide from right to left
  | 'slideUp' // Slide from bottom to top
  | 'slideDown' // Slide from top to bottom
  | 'zoom' // Zoom in/out
  | 'split' // Split-screen vertical animation
  | 'none'; // Instant change

interface CarouselProps {
  slides: CarouselSlide[];
  enableGlass?: boolean;
  showDots?: boolean;
  autoPlayInterval?: number;
  transition?: TransitionEffect;
}

const Carousel: React.FC<CarouselProps> = ({
  slides,
  enableGlass = false,
  showDots = false,
  autoPlayInterval = 5000,
  transition = 'slide',
}) => {
  // Use SplitSlideshow for split transition effect
  if (transition === 'split') {
    return (
      <SplitSlideshow
        slides={slides}
        enableGlass={enableGlass}
        showDots={showDots}
        autoPlayInterval={autoPlayInterval}
        transition={transition}
      />
    );
  }

  const [current, setCurrent] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setDirection('next');
      setIsTransitioning(true);
      setTimeout(
        () => {
          setCurrent(c => (c + 1) % slides.length);
          setIsTransitioning(false);
        },
        transition === 'none' ? 0 : 500
      );
    }, autoPlayInterval);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [slides.length, autoPlayInterval, transition]);

  const handleSlideChange = (index: number) => {
    setDirection(index > current ? 'next' : 'prev');
    setIsTransitioning(true);
    setTimeout(
      () => {
        setCurrent(index);
        setIsTransitioning(false);
      },
      transition === 'none' ? 0 : 500
    );
  };

  // Get transition classes based on transition type
  const getTransitionClasses = () => {
    const baseClasses = 'w-full h-full absolute inset-0';

    switch (transition) {
      case 'fade':
        return `${baseClasses} transition-opacity duration-500 ${
          isTransitioning ? 'opacity-0' : 'opacity-100'
        }`;

      case 'slide':
        return `${baseClasses} transition-transform duration-500 ease-in-out ${
          isTransitioning
            ? direction === 'next'
              ? '-translate-x-full'
              : 'translate-x-full'
            : 'translate-x-0'
        }`;

      case 'slideUp':
        return `${baseClasses} transition-transform duration-500 ease-in-out ${
          isTransitioning ? '-translate-y-full' : 'translate-y-0'
        }`;

      case 'slideDown':
        return `${baseClasses} transition-transform duration-500 ease-in-out ${
          isTransitioning ? 'translate-y-full' : 'translate-y-0'
        }`;

      case 'zoom':
        return `${baseClasses} transition-all duration-500 ease-in-out ${
          isTransitioning ? 'scale-0 opacity-0' : 'scale-100 opacity-100'
        }`;

      case 'none':
        return baseClasses;

      default:
        return `${baseClasses} transition-transform duration-500 ease-in-out`;
    }
  };

  const hasDescription = slides.some(slide => slide.description);

  return (
    <Squircle
      cornerRadius={24}
      cornerSmoothing={1}
      className='w-full h-full overflow-hidden relative'
    >
      <div className='w-full h-full relative'>
        <div className={getTransitionClasses()}>
          <Squircle cornerRadius={24} cornerSmoothing={1}>
            <img
              src={slides[current].img}
              alt={slides[current].title}
              className='object-cover w-full h-full'
            />
          </Squircle>

          {/* Slide content overlay */}
          {hasDescription && slides[current].description && (
            <Squircle
              cornerRadius={24}
              cornerSmoothing={1}
              className={`absolute left-6 overflow-hidden right-5 top-155 w-267 text-white z-10 px-6 pt-6 pb-6
                            ${
                              enableGlass
                                ? 'backdrop-blur-xl bg-white/10 border-t border-white/20 dark:bg-white/5'
                                : 'bg-[#006B8F]'
                            }`}
            >
              <h2
                className={`text-3xl md:text-4xl mb-4 max-w-[70%] font-semibold ml-4 mr-4 ${enableGlass ? 'drop-shadow-lg' : ''}`}
              >
                {slides[current].title}
              </h2>
              <p
                className={`text-base md:text-lg max-w-[70%] leading-relaxed ml-4 mr-4 ${enableGlass ? 'drop-shadow-md' : ''}`}
              >
                {slides[current].description}
              </p>
            </Squircle>
          )}
        </div>
      </div>

      {/* Navigation dots */}
      {showDots && slides.length > 1 && (
        <div className='absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-3 z-30'>
          {slides.map((_, index) => (
            <button
              key={index}
              aria-label={`Go to slide ${index + 1}`}
              className={`w-2.5 h-2.5 rounded-full transition-all duration-300
                          ${current === index ? 'bg-white' : 'bg-white/50 hover:bg-white/70'}`}
              onClick={() => handleSlideChange(index)}
            />
          ))}
        </div>
      )}
    </Squircle>
  );
};

export default Carousel;
