import { useState, useEffect, useRef } from 'react';

interface TypewriterProps {
  text: string;
  speed?: number;
  onComplete?: () => void;
}

export function useTypewriter({ text, speed = 30, onComplete }: TypewriterProps) {
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(true);
  const [isSkipped, setIsSkipped] = useState(false);
  const textRef = useRef(text);

  // Reset when text changes
  useEffect(() => {
    setDisplayedText('');
    setIsTyping(true);
    setIsSkipped(false);
    textRef.current = text;
  }, [text]);

  useEffect(() => {
    if (!text) {
      setDisplayedText('');
      setIsTyping(false);
      return;
    }

    if (isSkipped || speed === 0) {
      setDisplayedText(text);
      setIsTyping(false);
      onComplete?.();
      return;
    }

    // If already finished
    if (displayedText.length >= text.length) {
      setIsTyping(false);
      return;
    }

    const interval = setInterval(() => {
      setDisplayedText((prev) => {
        if (prev.length < textRef.current.length) {
          const nextChar = textRef.current.charAt(prev.length);
          return prev + nextChar;
        }
        return prev;
      });
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed, isSkipped, onComplete]);

  // Separate effect to handle completion when displayedText reaches text length
  useEffect(() => {
    if (text && displayedText.length >= text.length && isTyping) {
      setIsTyping(false);
      onComplete?.();
    }
  }, [displayedText.length, text, isTyping, onComplete]);

  const skip = () => setIsSkipped(true);

  return { displayedText, isTyping, skip };
}
