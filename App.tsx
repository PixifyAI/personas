/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, ChangeEvent, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { generatePersonaImage, generatePromptForPersona } from './services/geminiService';
import PolaroidCard from './components/PolaroidCard';
import EditablePersonaList from './components/EditablePersonaList';
import { createAlbumPage } from './lib/albumUtils';

const DEFAULT_PERSONAS = [
    { name: 'Superhero', prompt: 'Reimagine the person in this photo as a dynamic, comic book style superhero flying over a city. The output must be a photorealistic image showing the person clearly.' },
    { name: '80s Rocker', prompt: 'Reimagine the person in this photo as an 80s glam rock star, on a neon-lit stage with a microphone. The output must be a photorealistic image showing the person clearly.' },
    { name: 'Jungle Explorer', prompt: 'Reimagine the person in this photo as a rugged explorer in a dense, mysterious jungle, holding a map. The output must be a photorealistic image showing the person clearly.' },
    { name: 'Astronaut', prompt: 'Reimagine the person in this photo as an astronaut floating in the vastness of space, with Earth visible in the background. The output must be a photorealistic image showing the person clearly.' },
    { name: 'Cyberpunk Hacker', prompt: 'Reimagine the person in this photo as a cyberpunk hacker in a futuristic, neon-drenched city alleyway. The output must be a photorealistic image showing the person clearly.' },
    { name: 'Fantasy Knight', prompt: 'Reimagine the person in this photo as a noble fantasy knight in shining armor, with a castle in the background. The output must be a photorealistic image showing the person clearly.' },
];

// Pre-defined positions for a scattered look on desktop
const POSITIONS = [
    { top: '10%', left: '5%', rotate: -8 },   // Back left
    { top: '5%', left: '35%', rotate: 5 },    // Back middle
    { top: '12%', left: '65%', rotate: 10 },  // Back right
    { top: '45%', left: '15%', rotate: 7 },   // Front left
    { top: '40%', left: '45%', rotate: -12 }, // Front middle
    { top: '48%', left: '70%', rotate: 3 },   // Front right
];

const GHOST_POLAROIDS_CONFIG = [
  { initial: { x: "-150%", y: "-100%", rotate: -30 }, transition: { delay: 0.2 } },
  { initial: { x: "150%", y: "-80%", rotate: 25 }, transition: { delay: 0.4 } },
  { initial: { x: "-120%", y: "120%", rotate: 45 }, transition: { delay: 0.6 } },
  { initial: { x: "180%", y: "90%", rotate: -20 }, transition: { delay: 0.8 } },
  { initial: { x: "0%", y: "-200%", rotate: 0 }, transition: { delay: 0.5 } },
  { initial: { x: "100%", y: "150%", rotate: 10 }, transition: { delay: 0.3 } },
];


type ImageStatus = 'pending' | 'done' | 'error';
interface GeneratedImage {
    status: ImageStatus;
    url?: string;
    error?: string;
}

const primaryButtonClasses = "font-permanent-marker text-xl text-center text-black bg-yellow-400 py-3 px-8 rounded-sm transform transition-transform duration-200 hover:scale-105 hover:-rotate-2 hover:bg-yellow-300 shadow-[2px_2px_0px_2px_rgba(0,0,0,0.2)]";
const secondaryButtonClasses = "font-permanent-marker text-xl text-center text-white bg-white/10 backdrop-blur-sm border-2 border-white/80 py-3 px-8 rounded-sm transform transition-transform duration-200 hover:scale-105 hover:rotate-2 hover:bg-white hover:text-black";

const useMediaQuery = (query: string) => {
    const [matches, setMatches] = useState(false);
    useEffect(() => {
        const media = window.matchMedia(query);
        if (media.matches !== matches) {
            setMatches(media.matches);
        }
        const listener = () => setMatches(media.matches);
        window.addEventListener('resize', listener);
        return () => window.removeEventListener('resize', listener);
    }, [matches, query]);
    return matches;
};

function App() {
    const [uploadedImage, setUploadedImage] = useState<string | null>(null);
    const [generatedImages, setGeneratedImages] = useState<Record<string, GeneratedImage>>({});
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isDownloading, setIsDownloading] = useState<boolean>(false);
    const [appState, setAppState] = useState<'idle' | 'image-uploaded' | 'generating' | 'results-shown'>('idle');
    const [personas, setPersonas] = useState(DEFAULT_PERSONAS);
    const dragAreaRef = useRef<HTMLDivElement>(null);
    const isMobile = useMediaQuery('(max-width: 768px)');


    const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            const reader = new FileReader();
            reader.onloadend = () => {
                setUploadedImage(reader.result as string);
                setAppState('image-uploaded');
                setGeneratedImages({}); // Clear previous results
            };
            reader.readAsDataURL(file);
        }
    };

    const handleGenerateClick = async () => {
        if (!uploadedImage) return;

        setIsLoading(true);
        setAppState('generating');
        
        const initialImages: Record<string, GeneratedImage> = {};
        personas.forEach(persona => {
            initialImages[persona.name] = { status: 'pending' };
        });
        setGeneratedImages(initialImages);

        const concurrencyLimit = 2; // Process two personas at a time
        const personasQueue = [...personas];

        const processPersona = async (persona: {name: string, prompt: string}) => {
            try {
                const resultUrl = await generatePersonaImage(uploadedImage, persona.prompt);
                setGeneratedImages(prev => ({
                    ...prev,
                    [persona.name]: { status: 'done', url: resultUrl },
                }));
            } catch (err) {
                const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
                setGeneratedImages(prev => ({
                    ...prev,
                    [persona.name]: { status: 'error', error: errorMessage },
                }));
                console.error(`Failed to generate image for ${persona.name}:`, err);
            }
        };

        const workers = Array(concurrencyLimit).fill(null).map(async () => {
            while (personasQueue.length > 0) {
                const persona = personasQueue.shift();
                if (persona) {
                    await processPersona(persona);
                }
            }
        });

        await Promise.all(workers);

        setIsLoading(false);
        setAppState('results-shown');
    };

    // Handler for editing persona names on the results screen
    const handleCaptionChange = (oldName: string, newName: string) => {
        if (personas.some(p => p.name === newName)) {
            console.warn(`Persona name "${newName}" already exists.`);
            return;
        }

        setPersonas(currentPersonas =>
            currentPersonas.map(p => (p.name === oldName ? { ...p, name: newName } : p))
        );

        setGeneratedImages(currentImages => {
            const newImages = { ...currentImages };
            if (newImages[oldName]) {
                newImages[newName] = newImages[oldName];
                delete newImages[oldName];
            }
            return newImages;
        });
    };

    // Handler for editing persona names on the upload screen (before generation)
    const handlePersonaNameChange = (index: number, newName: string) => {
        const trimmedName = newName.trim();
        if (!trimmedName) return;

        if (personas.some((p, i) => i !== index && p.name.toLowerCase() === trimmedName.toLowerCase())) {
            console.warn(`Persona name "${trimmedName}" already exists.`);
            return;
        }
    
        setPersonas(currentPersonas =>
            currentPersonas.map((p, i) => (i === index ? { ...p, name: trimmedName } : p))
        );
    };

    const handleRegeneratePersona = async (personaName: string) => {
        if (!uploadedImage) return;

        let persona = personas.find(p => p.name === personaName);
        if (!persona) {
            console.error(`Persona "${personaName}" not found.`);
            return;
        }

        if (generatedImages[personaName]?.status === 'pending') {
            return;
        }
        
        console.log(`Regenerating image for ${personaName}...`);

        setGeneratedImages(prev => ({
            ...prev,
            [personaName]: { status: 'pending' },
        }));

        try {
            let finalPrompt = persona.prompt;
            const isCustomPersona = !DEFAULT_PERSONAS.some(p => p.prompt === persona.prompt);

            if (isCustomPersona) {
                console.log(`Custom persona detected. Generating a new prompt for "${persona.name}"...`);
                const newPrompt = await generatePromptForPersona(persona.name);
                setPersonas(currentPersonas =>
                    currentPersonas.map(p => (p.name === personaName ? { ...p, prompt: newPrompt } : p))
                );
                finalPrompt = newPrompt;
            }

            const resultUrl = await generatePersonaImage(uploadedImage, finalPrompt);
            setGeneratedImages(prev => ({
                ...prev,
                [personaName]: { status: 'done', url: resultUrl },
            }));
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
            setGeneratedImages(prev => ({
                ...prev,
                [personaName]: { status: 'error', error: errorMessage },
            }));
            console.error(`Failed to regenerate image for ${personaName}:`, err);
        }
    };
    
    const handleReset = () => {
        setUploadedImage(null);
        setGeneratedImages({});
        setAppState('idle');
        setPersonas(DEFAULT_PERSONAS);
    };

    const handleDownloadIndividualImage = (personaName: string) => {
        const image = generatedImages[personaName];
        if (image?.status === 'done' && image.url) {
            const link = document.createElement('a');
            link.href = image.url;
            link.download = `persona-creator-${personaName}.jpg`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    const handleDownloadAlbum = async () => {
        setIsDownloading(true);
        try {
            const imageData = Object.entries(generatedImages)
                .filter(([, image]) => image.status === 'done' && image.url)
                .reduce((acc, [personaName, image]) => {
                    acc[personaName] = image!.url!;
                    return acc;
                }, {} as Record<string, string>);

            if (Object.keys(imageData).length < personas.length) {
                alert("Please wait for all images to finish generating before downloading the album.");
                setIsDownloading(false);
                return;
            }

            const albumDataUrl = await createAlbumPage(imageData);

            const link = document.createElement('a');
            link.href = albumDataUrl;
            link.download = 'persona-creator-album.jpg';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

        } catch (error) {
            console.error("Failed to create or download album:", error);
            alert("Sorry, there was an error creating your album. Please try again.");
        } finally {
            setIsDownloading(false);
        }
    };

    return (
        <main className="bg-black text-neutral-200 min-h-screen w-full flex flex-col items-center justify-center p-4 pb-12 overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-full bg-grid-white/[0.05]"></div>
            
            <div className="z-10 flex flex-col items-center justify-center w-full h-full flex-1 min-h-0">
                <div className="text-center mb-10">
                    <h1 className="text-6xl md:text-8xl font-caveat font-bold text-neutral-100">AI Persona Creator</h1>
                    <p className="font-permanent-marker text-neutral-300 mt-2 text-xl tracking-wide">Transform your photo into epic personas.</p>
                </div>

                {appState === 'idle' && (
                     <div className="relative flex flex-col items-center justify-center w-full">
                        {/* Ghost polaroids for intro animation */}
                        {GHOST_POLAROIDS_CONFIG.map((config, index) => (
                             <motion.div
                                key={index}
                                className="absolute w-80 h-[26rem] rounded-md p-4 bg-neutral-100/10 blur-sm"
                                initial={config.initial}
                                animate={{
                                    x: "0%", y: "0%", rotate: (Math.random() * 20) - 10
                                }}
                                transition={{ ...config.transition, duration: 1.5, ease: "circOut" }}
                            />
                        ))}
                        <label htmlFor="image-upload" className={`${primaryButtonClasses} cursor-pointer z-10`}>
                            Upload Your Photo
                        </label>
                        <input id="image-upload" type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </div>
                )}

                {appState === 'image-uploaded' && (
                    <div className="flex flex-col items-center gap-8 w-full max-w-lg">
                        <div className="relative w-80 h-80 rounded-lg overflow-hidden shadow-2xl">
                             <img src={uploadedImage!} alt="Your upload" className="w-full h-full object-cover" />
                        </div>
                        
                        <EditablePersonaList 
                            personas={personas}
                            onPersonaNameChange={handlePersonaNameChange}
                        />

                        <button onClick={handleGenerateClick} className={primaryButtonClasses}>
                            Generate Personas
                        </button>
                        <button onClick={handleReset} className="text-neutral-400 hover:text-white transition-colors text-sm">
                            Upload a different photo
                        </button>
                    </div>
                )}

                {(appState === 'generating' || appState === 'results-shown') && (
                     <div className="w-full flex-1 relative flex flex-col">
                        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex gap-4 items-center">
                            <button onClick={handleReset} className={secondaryButtonClasses}>Start Over</button>
                            <button onClick={handleDownloadAlbum} disabled={isDownloading || isLoading} className={`${primaryButtonClasses} disabled:bg-neutral-500 disabled:cursor-not-allowed`}>
                                {isDownloading ? 'Downloading...' : 'Download Album'}
                            </button>
                        </div>

                        <div ref={dragAreaRef} className="relative w-full flex-1 max-w-7xl mx-auto">
                            {isMobile ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 mt-24 px-4">
                                    {personas.map((persona, index) => (
                                         <PolaroidCard
                                            key={persona.name}
                                            caption={persona.name}
                                            status={generatedImages[persona.name]?.status || 'pending'}
                                            imageUrl={generatedImages[persona.name]?.url}
                                            error={generatedImages[persona.name]?.error}
                                            onShake={handleRegeneratePersona}
                                            onDownload={handleDownloadIndividualImage}
                                            onCaptionChange={handleCaptionChange}
                                            isMobile={isMobile}
                                        />
                                    ))}
                                </div>
                            ) : (
                                personas.map((persona, index) => (
                                    <motion.div
                                        key={persona.name}
                                        className="absolute"
                                        style={{
                                            top: POSITIONS[index % POSITIONS.length].top,
                                            left: POSITIONS[index % POSITIONS.length].left,
                                        }}
                                        initial={{ scale: 0.5, opacity: 0, rotate: (Math.random() - 0.5) * 50 }}
                                        animate={{ scale: 1, opacity: 1, rotate: POSITIONS[index % POSITIONS.length].rotate }}
                                        whileHover={{ scale: 1.1, rotate: 0, zIndex: 10 }}
                                        transition={{ type: 'spring', stiffness: 100, damping: 10, delay: index * 0.1 }}
                                    >
                                        <PolaroidCard
                                            caption={persona.name}
                                            status={generatedImages[persona.name]?.status || 'pending'}
                                            imageUrl={generatedImages[persona.name]?.url}
                                            error={generatedImages[persona.name]?.error}
                                            dragConstraintsRef={dragAreaRef}
                                            onShake={handleRegeneratePersona}
                                            onDownload={handleDownloadIndividualImage}
                                            onCaptionChange={handleCaptionChange}
                                            isMobile={isMobile}
                                        />
                                    </motion.div>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}

export default App;