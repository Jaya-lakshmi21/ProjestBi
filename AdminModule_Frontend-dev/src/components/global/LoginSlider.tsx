import { useState, useEffect } from 'react';

interface Slide {
  image: string;
  title: string;
  description: string;
}

interface LoginSliderProps {
  enableGlass?: boolean;
}

const LoginSlider: React.FC<LoginSliderProps> = ({ enableGlass = true }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [fadeIn, setFadeIn] = useState(true);

  const slides: Slide[] = [
    {
      image: '/images/Slide1.jpg',
      title: 'Smarter Energy Management',
      description:
        'Optimize energy use with real-time monitoring, anomaly detection, and a centralized dashboard for smarter, cost-effective decisions.',
    },
    {
      image: '/images/Slide2.jpg',
      title: 'Stay Connected, Stay Informed',
      description:
        'Access billing history, payment details, and real-time updates. Get instant reminders and manage energy anytime with complete flexibility.',
    },
    {
      image: '/images/Slide3.jpg',
      title: 'Your Energy, Your Control',
      description:
        'Track usage, monitor savings, and stay in charge with intuitive dashboards, instant insights, and easy access anytime, anywhere.',
    },
    // {
    //   image: 'images/meter-eval.jpg',
    //   title: 'Powering Your Experience, Effortlessly',
    //   description:
    //     'Manage your account, track bills, and control energy usage—all in one seamless dashboard with real-time insights and secure access.',
    // },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setFadeIn(false);
      setTimeout(() => {
        setCurrentSlide(prev => (prev === slides.length - 1 ? 0 : prev + 1));
        setFadeIn(true);
      }, 300);
    }, 3000);

    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <div className='w-full h-full overflow-hidden rounded-2xl relative'>
      <div
        className={`w-full h-full transition-opacity duration-500 ease-in-out ${fadeIn ? 'opacity-100' : 'opacity-0'}`}
      >
        <div className='w-full h-full relative'>
          <img
            src={slides[currentSlide].image}
            alt={slides[currentSlide].title}
            className='w-full h-full object-contain'
          />
          {/* Glassmorphism slide content */}
          <div className='absolute bottom-0 left-0 right-0 w-full text-white z-10'>
            <div
              className={`relative px-8 pt-8 pb-8 
                            ${
                              enableGlass
                                ? 'backdrop-blur-xl bg-white/10 border-t border-white/20 shadow-2xl dark:bg-white/5'
                                : 'bg-[#005c8ebd] dark:bg-opacity-80'
                            }`}
            >
              <h2
                className={`text-3xl md:text-4xl italic mb-4 max-w-[70%] font-semibold ${enableGlass ? 'drop-shadow-lg' : ''}`}
              >
                {slides[currentSlide].title}
              </h2>
              <p
                className={`text-base md:text-lg max-w-[70%] leading-relaxed ${enableGlass ? 'drop-shadow-md' : ''}`}
              >
                {slides[currentSlide].description}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginSlider;
