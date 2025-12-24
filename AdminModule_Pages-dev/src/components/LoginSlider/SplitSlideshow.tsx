import { useRef, useState, useEffect } from 'react';
import Slider from 'react-slick';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';
import './SplitSlideshow.css';
import { Squircle } from '@squircle-js/react';
import VersionManager from '@/utils/VersionController';

// Match Carousel's interface exactly
export interface CarouselSlide {
  title: string;
  img: string;
  description?: string;
}

// Match Carousel's prop structure
interface SplitSlideshowProps {
  slides: CarouselSlide[];
  enableGlass?: boolean;
  showDots?: boolean;
  autoPlayInterval?: number;
  transition?: string;
  version?: string;
}

/**
 * SplitSlideshow - Matches Carousel prop interface
 * Drop-in replacement with split-screen animation
 */
const SplitSlideshow: React.FC<SplitSlideshowProps> = ({
  slides,
  enableGlass = false,
  showDots = true,
  autoPlayInterval = 3000,
  version: versionProp,
}) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "split-slideshow-component";
    const versionManager = VersionManager.getInstance();
    
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  const sliderLeftRef = useRef<Slider>(null);
  const sliderRightRef = useRef<Slider>(null);
  const [imagesLoaded, setImagesLoaded] = useState<boolean>(false);
  const [current, setCurrent] = useState<number>(0);

  const maxItems = slides.length;
  const hasDescription = slides.some(slide => slide.description);

  // Preload images for smooth display
  useEffect(() => {
    const imagePromises = slides.map(slide => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => {
          console.error(`Failed to load: ${slide.img}`);
          reject();
        };
        img.src = slide.img;
      });
    });

    Promise.allSettled(imagePromises).then(() => {
      setImagesLoaded(true);
    });
  }, [slides]);

  const settingsLeft = {
    vertical: true,
    verticalSwiping: true,
    arrows: false,
    infinite: true,
    dots: false, // Disable Slick's built-in dots, use custom
    speed: 1000,
    autoplay: autoPlayInterval > 0,
    autoplaySpeed: autoPlayInterval,
    pauseOnHover: true,
    cssEase: 'cubic-bezier(0.7, 0, 0.3, 1)',
    beforeChange: (currentSlide: number, nextSlide: number) => {
      setCurrent(nextSlide);
      if (currentSlide > nextSlide && nextSlide === 0 && currentSlide === maxItems - 1) {
        sliderRightRef.current?.slickGoTo(-1);
      } else if (currentSlide < nextSlide && currentSlide === 0 && nextSlide === maxItems - 1) {
        sliderRightRef.current?.slickGoTo(maxItems);
      } else {
        sliderRightRef.current?.slickGoTo(maxItems - 1 - nextSlide);
      }
    },
  };

  const settingsRight = {
    swipe: false,
    vertical: true,
    arrows: false,
    infinite: true,
    speed: 950,
    cssEase: 'cubic-bezier(0.7, 0, 0.3, 1)',
    initialSlide: maxItems - 1,
  };

  useEffect(() => {
    const handleWheel = (event: Event) => {
      const wheelEvent = event as WheelEvent;
      wheelEvent.preventDefault();
      if (wheelEvent.deltaX > 0 || wheelEvent.deltaY < 0) {
        sliderLeftRef.current?.slickNext();
      } else if (wheelEvent.deltaX < 0 || wheelEvent.deltaY > 0) {
        sliderLeftRef.current?.slickPrev();
      }
    };

    const sliderElement = document.querySelector('.split-slideshow .slideshow-left');
    if (sliderElement) {
      sliderElement.addEventListener('wheel', handleWheel as EventListener, { passive: false });
    }

    return () => {
      if (sliderElement) {
        sliderElement.removeEventListener('wheel', handleWheel as EventListener);
      }
    };
  }, []);

  const reversedSlides = [...slides].reverse();

  // Handle dot click
  const handleDotClick = (index: number) => {
    sliderLeftRef.current?.slickGoTo(index);
  };

  return (
    <Squircle
      cornerRadius={24}
      cornerSmoothing={1}
      className='split-slideshow-wrapper'
      style={{ position: 'relative', width: '100%', height: '100%' }}
    >
      <Squircle
        cornerRadius={24}
        cornerSmoothing={1}
        className='w-full h-full overflow-hidden relative'
      >
        <div className='w-full h-full overflow-hidden relative'>
          {/* Loading indicator */}
          {!imagesLoaded && (
            <div className='absolute inset-0 flex items-center justify-center bg-gray-900 z-50'>
              <div className='split-slideshow-loader'>
                <div className='loader-ring'></div>
                <div className='loader-ring'></div>
                <div className='loader-ring'></div>
                <div className='loader-ring'></div>
              </div>
            </div>
          )}

          {/* Split Slideshow */}
          <div
            className='split-slideshow w-full h-full'
            style={{
              opacity: imagesLoaded ? 1 : 0,
              transition: 'opacity 0.5s',
              position: 'relative',
            }}
          >
            {/* Left Slideshow */}
            <div className='slideshow slideshow-left'>
              <div className='slider'>
                <Slider ref={sliderLeftRef} {...settingsLeft}>
                  {slides.map((slide, index) => (
                    <div key={`left-${index}`} className='item'>
                      <img
                        src={slide.img}
                        alt={slide.title}
                        className='object-cover w-full h-full'
                        draggable={false}
                      />
                    </div>
                  ))}
                </Slider>
              </div>
            </div>

            {/* Right Slideshow */}
            <div className='slideshow slideshow-right'>
              <div className='slider'>
                <Slider ref={sliderRightRef} {...settingsRight}>
                  {reversedSlides.map((slide, index) => (
                    <div key={`right-${index}`} className='item'>
                      <img
                        src={slide.img}
                        alt={slide.title}
                        className='object-cover w-full h-full'
                        draggable={false}
                      />
                    </div>
                  ))}
                </Slider>
              </div>
            </div>

            {/* Description Section - Copied from Carousel */}
            {hasDescription && slides[current].description && (
              <Squircle
                key={`desc-${current}`}
                cornerRadius={24}
                cornerSmoothing={1}
                className={`absolute left-6 right-5 top-168 w-267 z-10 overflow-hidden`}
              >
                <Squircle
                  cornerRadius={24}
                  cornerSmoothing={1}
                  className={`text-white px-8 pt-8 pb-8 ${
                    enableGlass ? 'bg-primary/100 dark:bg-white/5' : 'bg-[#006B8F]'
                  } isolate`}
                >
                  <h2
                    className={`text-3xl md:text-4xl mb-4 max-w-[70%] font-semibold ml-4 mr-4 ${enableGlass ? '' : ''}`}
                  >
                    {slides[current].title}
                  </h2>
                  <p
                    className={`text-base md:text-lg max-w-[70%] leading-relaxed ml-4 mr-4 ${enableGlass ? '' : ''}`}
                  >
                    {slides[current].description}
                  </p>
                </Squircle>
              </Squircle>
            )}
          </div>
        </div>
      </Squircle>

      {/* Custom Navigation Dots - Rendered OUTSIDE clipped containers */}
      {showDots && (
        <div className='split-slideshow-dots'>
          {slides.map((_, index) => (
            <button
              key={`dot-${index}`}
              className={`split-dot ${current === index ? 'split-dot-active' : ''}`}
              onClick={() => handleDotClick(index)}
              aria-label={`Go to slide ${index + 1}`}
              aria-current={current === index ? 'true' : 'false'}
            />
          ))}
        </div>
      )}
    </Squircle>
  );
};

export default SplitSlideshow;
