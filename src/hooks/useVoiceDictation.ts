import { useState, useRef, useEffect, useCallback } from 'react';

interface UseVoiceDictationOptions {
  lang?: string;
  onTranscriptUpdate?: (text: string) => void;
}

export function useVoiceDictation({ lang = 'es-CL', onTranscriptUpdate }: UseVoiceDictationOptions = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSupported, setIsSupported] = useState(false);
  const recognitionRef = useRef<any>(null);
  const baseTextRef = useRef('');

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setIsSupported(!!SpeechRecognition);

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = lang;

      recognition.onresult = (event: any) => {
        let interim = '';
        let final = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item.isFinal) {
            final += item[0].transcript + ' ';
          } else {
            interim += item[0].transcript;
          }
        }

        const combined = (baseTextRef.current + ' ' + final + interim).trim();
        setTranscript(combined);
        if (onTranscriptUpdate) {
          onTranscriptUpdate(combined);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error !== 'no-speech') {
          setIsListening(false);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, [lang, onTranscriptUpdate]);

  const startDictation = useCallback((initialText = '') => {
    baseTextRef.current = initialText;
    setTranscript(initialText);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.warn('Error starting speech recognition:', err);
      }
    }
  }, []);

  const stopDictation = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    setIsListening(false);
  }, []);

  const toggleDictation = useCallback((currentText = '') => {
    if (isListening) {
      stopDictation();
    } else {
      startDictation(currentText);
    }
  }, [isListening, startDictation, stopDictation]);

  return {
    isListening,
    transcript,
    setTranscript,
    isSupported,
    startDictation,
    stopDictation,
    toggleDictation
  };
}
