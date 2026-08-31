"use client";

import { useEffect, useRef, useState } from "react";
import { AmbientCanvas } from "./AmbientCanvas";
import { biomes, type Biome, type Species } from "../data/biomes";

type Screen = "map" | "mission" | "success";
type Feedback = "idle" | "hint" | "wrong" | "correct" | "repeat";

const progressKey = "biomas-brasileiros-progresso-v2";
const legacyProgressKey = "biomas-brasileiros-progresso-v1";

// One-line rollback: false restores the original layered scenes and actors.
const USE_SCENE_V2 = true;

type SceneHotspot = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  spriteX?: number;
  spriteY?: number;
  actorOffsetX?: number;
  actorOffsetY?: number;
};
type IntegratedScene = { image: string; preview: string; animals: string; hotspots: SceneHotspot[] };

const integratedScenes: Record<string, IntegratedScene> = {
  amazonia: {
    image: "/scene-v2/amazonia-layered-bg-v7.png",
    preview: "/scene-v2/amazonia-teen-v5.png",
    animals: "/scene-v2/amazonia-animals-v7.png",
    hotspots: [
      { id: "castanheira", x: 10, y: 40, width: 17, height: 72 },
      { id: "cutia", x: 17, y: 69, width: 8, height: 20, spriteX: 14, actorOffsetX: 3 },
      { id: "onca", x: 52, y: 69, width: 14, height: 25 },
      { id: "embauba", x: 76, y: 40, width: 14, height: 69 },
      { id: "preguica", x: 84, y: 39, width: 10, height: 22 },
      { id: "harpia", x: 94, y: 20, width: 8, height: 25 },
    ],
  },
  caatinga: {
    image: "/scene-v2/caatinga-layered-bg-v7.png",
    preview: "/scene-v2/caatinga-grass-v6.png",
    animals: "/scene-v2/caatinga-animals-v8.png",
    hotspots: [
      { id: "capim-caatinga", x: 16, y: 58, width: 11, height: 34 },
      { id: "prea", x: 13, y: 72, width: 7, height: 18 },
      { id: "onca-parda", x: 43, y: 66, width: 15, height: 27 },
      { id: "mandacaru", x: 61, y: 43, width: 12, height: 58 },
      { id: "moco", x: 88, y: 68, width: 8, height: 18 },
      { id: "carcara", x: 91, y: 18, width: 8, height: 25 },
    ],
  },
  cerrado: {
    image: "/scene-v2/cerrado-layered-bg-v7.png",
    preview: "/scene-v2/cerrado-grass-v6.png",
    animals: "/scene-v2/cerrado-animals-v8.png",
    hotspots: [
      { id: "capim-cerrado", x: 53, y: 60, width: 11, height: 34 },
      { id: "gafanhoto", x: 42, y: 76, width: 7, height: 14 },
      { id: "lobo-guara", x: 74, y: 57, width: 13, height: 29 },
      { id: "pequizeiro", x: 13, y: 34, width: 19, height: 62 },
      { id: "rato-campo", x: 7, y: 71, width: 7, height: 16 },
      { id: "seriema", x: 88, y: 61, width: 9, height: 28 },
    ],
  },
  "mata-atlantica": {
    image: "/scene-v2/mata-atlantica-layered-bg-v7.png",
    preview: "/scene-v2/mata-atlantica-teen-v5.png",
    animals: "/scene-v2/mata-atlantica-animals-v8.png",
    hotspots: [
      { id: "embauba", x: 76, y: 41, width: 13, height: 68 },
      { id: "preguica", x: 86, y: 43, width: 9, height: 20 },
      { id: "onca", x: 51, y: 73, width: 13, height: 23 },
      { id: "figueira", x: 10, y: 42, width: 18, height: 76 },
      { id: "bugio", x: 24, y: 25, width: 8, height: 21 },
      { id: "harpia", x: 93, y: 20, width: 8, height: 25 },
    ],
  },
  pampa: {
    image: "/scene-v2/pampa-layered-bg-v7.png",
    preview: "/scene-v2/pampa-teen-v5.png",
    animals: "/scene-v2/pampa-animals-v8.png",
    hotspots: [
      { id: "capim-pampa", x: 15, y: 70, width: 15, height: 28 },
      { id: "tuco-tuco", x: 10, y: 80, width: 7, height: 14 },
      { id: "onca-parda", x: 46, y: 58, width: 14, height: 25 },
      { id: "butiazeiro", x: 76, y: 32, width: 12, height: 48 },
      { id: "veado-campeiro", x: 87, y: 53, width: 9, height: 23 },
      { id: "graxaim", x: 89, y: 75, width: 12, height: 21 },
    ],
  },
};

const chainKey = (chain: string[]) => chain.join(">");

function masteryStars(found: number, total: number) {
  if (found === 0) return 0;
  if (found >= total) return 3;
  return found >= 2 ? 2 : 1;
}

function Stars({ count, compact = false }: { count: number; compact?: boolean }) {
  return (
    <span className={compact ? "stars stars--compact" : "stars"} aria-label={`${count} de 3 estrelas`}>
      {[0, 1, 2].map((star) => (
        <span key={star} className={star < count ? "star star--won" : "star"}>★</span>
      ))}
    </span>
  );
}

function SpeciesArtwork({ species }: { species: Species }) {
  const [imageFailed, setImageFailed] = useState(false);
  if (species.image && !imageFailed) {
    return <img src={species.image} alt="" onError={() => setImageFailed(true)} />;
  }
  return <span aria-hidden="true">{species.emoji}</span>;
}

function ForestActors({
  species,
  answer,
  biomeId,
  onChoose,
}: {
  species: Species[];
  answer: string[];
  biomeId: string;
  onChoose?: (species: Species) => void;
}) {
  return (
    <div className="forest-actors forest-actors--six" aria-label="Seis seres vivos no cenário">
      {species.map((item, index) => {
        const selection = answer.indexOf(item.id);
        const selected = selection >= 0;
        return (
          <button
            key={item.id}
            type="button"
            className={`forest-actor forest-actor--slot-${index} forest-actor--${item.id} forest-actor--${item.role.toLowerCase().replace(" ", "-")} forest-actor--biome-${biomeId} ${selected ? "forest-actor--selected" : ""}`}
            data-actor={item.id}
            onClick={() => onChoose?.(item)}
            disabled={!onChoose || selected}
            aria-label={selected ? `${item.name}, posição ${selection + 1}` : `Selecionar ${item.name}`}
          >
            <span className="forest-actor__glow" aria-hidden="true" />
            <span className="forest-actor__habitat forest-actor__habitat--back" aria-hidden="true" />
            <span className="forest-actor__art"><SpeciesArtwork species={item} /></span>
            <span className="forest-actor__habitat forest-actor__habitat--front" aria-hidden="true" />
            <span className="forest-actor__life-mark" aria-hidden="true"><i /><i /><i /></span>
            <span className="forest-actor__name">{item.name}</span>
            {selected ? (
              <span className="forest-actor__order" aria-hidden="true">{selection + 1}</span>
            ) : (
              <span className="forest-actor__tap" aria-hidden="true">+</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function IntegratedAnimalLayers({
  biome,
  answer,
  hoveredId,
}: {
  biome: Biome;
  answer: string[];
  hoveredId: string | null;
}) {
  const scene = integratedScenes[biome.id];
  return (
    <div className="integrated-animal-layers" aria-hidden="true">
      {scene.hotspots.map((spot, index) => {
        const item = biome.species.find((species) => species.id === spot.id);
        if (!item || item.role === "Produtor") return null;
        const spritePadding = 2;
        const spriteX = spot.spriteX ?? spot.x;
        const spriteY = spot.spriteY ?? spot.y;
        const top = Math.max(0, spriteY - spot.height / 2 - spritePadding);
        const right = Math.max(0, 100 - (spriteX + spot.width / 2 + spritePadding));
        const bottom = Math.max(0, 100 - (spriteY + spot.height / 2 + spritePadding));
        const left = Math.max(0, spriteX - spot.width / 2 - spritePadding);
        return (
          <img
            key={item.id}
            className={`integrated-animal-layer ${hoveredId === item.id ? "integrated-animal-layer--hovered" : ""} ${answer.includes(item.id) ? "integrated-animal-layer--selected" : ""}`}
            src={scene.animals}
            alt=""
            draggable={false}
            style={{
              clipPath: `inset(${top}% ${right}% ${bottom}% ${left}%)`,
              transformOrigin: `${spriteX}% ${spriteY}%`,
              "--animal-delay": `${index * -1.13}s`,
              "--animal-offset-x": `${spot.actorOffsetX ?? 0}%`,
              "--animal-offset-y": `${spot.actorOffsetY ?? 0}%`,
            } as React.CSSProperties}
          />
        );
      })}
    </div>
  );
}

function IntegratedForestHotspots({
  biome,
  answer,
  onChoose,
  onHover,
}: {
  biome: Biome;
  answer: string[];
  onChoose?: (species: Species) => void;
  onHover?: (id: string | null) => void;
}) {
  const scene = integratedScenes[biome.id];
  return (
    <div className="integrated-hotspots" aria-label="Seis seres vivos integrados ao cenário">
      {scene.hotspots.map((spot) => {
        const item = biome.species.find((species) => species.id === spot.id);
        if (!item) return null;
        const selection = answer.indexOf(item.id);
        const selected = selection >= 0;
        const isProducer = item.role === "Produtor";
        return (
          <button
            key={item.id}
            type="button"
            className={`integrated-hotspot ${isProducer ? "integrated-hotspot--producer" : "integrated-hotspot--animal"} ${selected ? "integrated-hotspot--selected" : ""}`}
            style={{
              "--hotspot-x": `${spot.x}%`,
              "--hotspot-y": `${spot.y}%`,
              "--hotspot-width": `${spot.width}%`,
              "--hotspot-height": `${spot.height}%`,
            } as React.CSSProperties}
            onClick={() => onChoose?.(item)}
            onPointerEnter={() => onHover?.(isProducer ? null : item.id)}
            onPointerLeave={() => onHover?.(null)}
            disabled={!onChoose || selected}
            aria-label={selected ? `${item.name}, posição ${selection + 1}` : `Selecionar ${item.name}`}
          >
            {!isProducer && <span className="integrated-hotspot__presence" aria-hidden="true"><i /><i /></span>}
            <span className="integrated-hotspot__name">
              <strong>{selected && <b>{selection + 1}</b>}{item.name}</strong>
              <small>{selected ? "Selecionado" : isProducer ? "Produtor · escolher" : "Ser vivo · escolher"}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SceneDecor({ biomeId }: { biomeId: string }) {
  const isAmazon = biomeId === "amazonia";
  return (
    <>
      <div className="sun-rays" aria-hidden="true" />
      <div className="mist mist--one" aria-hidden="true" />
      <div className="mist mist--two" aria-hidden="true" />
      <div className="water-shimmer" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="forest-birds" aria-hidden="true"><i /><i /><i /></div>
      <div className="butterflies" aria-hidden="true"><i /><i /><i /></div>
      <div className={`scene-groundcover scene-groundcover--${biomeId}`} aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i />
      </div>
      <div className={`scene-small-life scene-small-life--${biomeId}`} aria-hidden="true"><i /><i /><i /><i /></div>
      {isAmazon && (
        <>
          <div className="world-producers" aria-hidden="true">
            <img
              className="world-producer world-producer--castanheira"
              src="/species/game-castanheira-v2.png"
              alt=""
              draggable={false}
            />
            <img
              className="world-producer world-producer--embauba"
              src="/species/catalog-embauba-v1.png"
              alt=""
              draggable={false}
            />
          </div>
          <div className="world-canopy-layer" aria-hidden="true">
            <img src="/scene/amazon-canopy-foreground-v1.png" alt="" draggable={false} />
            <img src="/scene/amazon-canopy-foreground-v1.png" alt="" draggable={false} />
          </div>
          <img className="world-occlusion world-occlusion--cutia" src="/scene/amazon-ground-cutia-v1.png" alt="" draggable={false} />
          <img className="world-sloth-tree" src="/scene/amazon-sloth-tree-integrated-v1.png" alt="" draggable={false} />
          <img className="world-occlusion world-occlusion--onca" src="/scene/amazon-foreground-right-v1.png" alt="" draggable={false} />
        </>
      )}
      <div className="foreground-leaves foreground-leaves--left" aria-hidden="true"><i /><i /><i /></div>
      <div className="foreground-leaves foreground-leaves--right" aria-hidden="true"><i /><i /><i /></div>
      <div className="forest-floor" aria-hidden="true" />
    </>
  );
}

export default function BiomeJourney() {
  const [screen, setScreen] = useState<Screen>("map");
  const [selectedBiome, setSelectedBiome] = useState<Biome>(biomes[0]);
  const [unlocked, setUnlocked] = useState(1);
  const [completed, setCompleted] = useState<Record<string, number>>({});
  const [discoveries, setDiscoveries] = useState<Record<string, string[]>>({});
  const [answer, setAnswer] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Feedback>("idle");
  const [sceneTap, setSceneTap] = useState<{ x: number; y: number; key: number } | null>(null);
  const [hoveredAnimal, setHoveredAnimal] = useState<string | null>(null);
  const [panEdges, setPanEdges] = useState({ start: true, end: false });
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, pointerId: -1, startX: 0, startScroll: 0, moved: false });

  const biomeDiscoveries = discoveries[selectedBiome.id] ?? [];
  const allChainsFound = biomeDiscoveries.length >= selectedBiome.chains.length;
  const exploredBiomes = Object.values(completed).filter((stars) => stars > 0).length;

  useEffect(() => {
    if (!USE_SCENE_V2) return;
    biomes.slice(selectedBiome.level - 1, selectedBiome.level + 1).forEach((biome) => {
      const image = new Image();
      image.src = integratedScenes[biome.id].image;
      const animals = new Image();
      animals.src = integratedScenes[biome.id].animals;
    });
  }, [selectedBiome.level]);

  useEffect(() => {
    let frame = 0;
    try {
      const readProgress = (key: string) => {
        const saved = window.localStorage.getItem(key);
        if (!saved) return {};
        return JSON.parse(saved) as {
          unlocked?: number;
          completed?: Record<string, number>;
          discoveries?: Record<string, string[]>;
        };
      };
      const progress = readProgress(progressKey);
      const legacy = readProgress(legacyProgressKey);
      if (!progress.unlocked && !legacy.unlocked) return;
      const mergedCompleted = Object.fromEntries(
        biomes.map((biome) => [
          biome.id,
          Math.max(progress.completed?.[biome.id] ?? 0, legacy.completed?.[biome.id] ?? 0),
        ]),
      );
      const mergedProgress = {
        unlocked: Math.max(progress.unlocked ?? 1, legacy.unlocked ?? 1),
        completed: mergedCompleted,
        discoveries: progress.discoveries ?? {},
      } satisfies {
        unlocked?: number;
        completed?: Record<string, number>;
        discoveries?: Record<string, string[]>;
      };
      frame = window.requestAnimationFrame(() => {
        setUnlocked(Math.max(1, Math.min(mergedProgress.unlocked, biomes.length)));
        setCompleted(mergedProgress.completed);
        setDiscoveries(mergedProgress.discoveries);
      });
    } catch {
      // Invalid local data simply starts a fresh expedition.
    }
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || screen === "map") return;
    const syncEdges = () => {
      const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      setPanEdges({ start: scroller.scrollLeft <= 8, end: scroller.scrollLeft >= max - 8 });
    };
    const frame = window.requestAnimationFrame(() => {
      scroller.scrollLeft = 0;
      syncEdges();
    });
    window.addEventListener("resize", syncEdges);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", syncEdges);
    };
  }, [screen, selectedBiome.id]);

  const updateView = (update: () => void) => {
    const transitionDocument = document as Document & {
      startViewTransition?: (callback: () => void) => { finished: Promise<void> };
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !transitionDocument.startViewTransition) {
      update();
      return;
    }
    transitionDocument.startViewTransition(update);
  };

  const openMission = (biome: Biome) => {
    if (biome.level > unlocked) return;
    updateView(() => {
      setSelectedBiome(biome);
      setAnswer([]);
      setFeedback("idle");
      setScreen("mission");
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const chooseSpecies = (species: Species) => {
    if (answer.includes(species.id) || answer.length === 3) return;
    setAnswer((current) => [...current, species.id]);
    setFeedback("idle");
  };

  const removeSpecies = (id: string) => {
    setAnswer((current) => current.filter((item) => item !== id));
    setFeedback("idle");
  };

  const checkAnswer = () => {
    const submittedKey = chainKey(answer);
    const isValid = selectedBiome.chains.some((chain) => chainKey(chain) === submittedKey);
    if (!isValid) {
      setFeedback("wrong");
      return;
    }

    if (biomeDiscoveries.includes(submittedKey)) {
      setFeedback("repeat");
      return;
    }

    const nextBiomeDiscoveries = [...biomeDiscoveries, submittedKey];
    const nextDiscoveries = { ...discoveries, [selectedBiome.id]: nextBiomeDiscoveries };
    const nextUnlocked = Math.min(biomes.length, Math.max(unlocked, selectedBiome.level + 1));
    const nextCompleted = {
      ...completed,
      [selectedBiome.id]: Math.max(
        completed[selectedBiome.id] ?? 0,
        masteryStars(nextBiomeDiscoveries.length, selectedBiome.chains.length),
      ),
    };
    setUnlocked(nextUnlocked);
    setCompleted(nextCompleted);
    setDiscoveries(nextDiscoveries);
    setFeedback("correct");
    window.localStorage.setItem(progressKey, JSON.stringify({
      unlocked: nextUnlocked,
      completed: nextCompleted,
      discoveries: nextDiscoveries,
    }));
  };

  const continueMission = () => {
    if (allChainsFound) {
      updateView(() => setScreen("success"));
      return;
    }
    setAnswer([]);
    setFeedback("idle");
  };

  const backToMap = () => {
    updateView(() => {
      setScreen("map");
      setAnswer([]);
      setFeedback("idle");
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const moveWorld = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX / rect.width - 0.5;
    const y = event.clientY / rect.height - 0.5;
    event.currentTarget.style.setProperty("--far-x", `${x * -12}px`);
    event.currentTarget.style.setProperty("--far-y", `${y * -8}px`);
    event.currentTarget.style.setProperty("--mid-x", `${x * 9}px`);
    event.currentTarget.style.setProperty("--mid-y", `${y * 6}px`);
    event.currentTarget.style.setProperty("--near-x", `${x * 22}px`);
    event.currentTarget.style.setProperty("--near-y", `${y * 13}px`);
  };

  const restWorld = (event: React.PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--far-x", "0px");
    event.currentTarget.style.setProperty("--far-y", "0px");
    event.currentTarget.style.setProperty("--mid-x", "0px");
    event.currentTarget.style.setProperty("--mid-y", "0px");
    event.currentTarget.style.setProperty("--near-x", "0px");
    event.currentTarget.style.setProperty("--near-y", "0px");
  };

  const reactWorld = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    const stage = (event.currentTarget as HTMLElement).closest("[data-world-stage]") as HTMLElement | null;
    const rect = stage?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
    setSceneTap({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
      key: Date.now(),
    });
  };

  const syncPanEdges = (scroller: HTMLDivElement) => {
    const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    setPanEdges({ start: scroller.scrollLeft <= 8, end: scroller.scrollLeft >= max - 8 });
  };

  const panScene = (direction: -1 | 1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.78, behavior: "smooth" });
  };

  const beginSceneDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: event.currentTarget.scrollLeft,
      moved: false,
    };
    event.currentTarget.classList.add("world-game__scroller--dragging");
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveSceneDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
    const distance = event.clientX - dragRef.current.startX;
    if (Math.abs(distance) > 5) dragRef.current.moved = true;
    event.currentTarget.scrollLeft = dragRef.current.startScroll - distance;
  };

  const endSceneDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
    dragRef.current.active = false;
    event.currentTarget.classList.remove("world-game__scroller--dragging");
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const panorama = (actorsAnswer: string[], onChoose?: (species: Species) => void, success = false) => (
    <>
      <div
        className="world-game__scroller"
        ref={scrollerRef}
        onScroll={(event) => syncPanEdges(event.currentTarget)}
        onPointerDown={beginSceneDrag}
        onPointerMove={moveSceneDrag}
        onPointerUp={endSceneDrag}
        onPointerCancel={endSceneDrag}
      >
        <div className={`world-game__stage ${USE_SCENE_V2 ? "world-game__stage--v2 world-game__stage--panorama" : ""}`} data-world-stage onClick={reactWorld}>
          {USE_SCENE_V2 ? (
            <>
              <div className="integrated-scene-fill" aria-hidden="true">
                <img src={integratedScenes[selectedBiome.id].image} alt="" draggable={false} />
              </div>
              <div
                className="integrated-scene"
                style={{ viewTransitionName: `scene-${selectedBiome.id}` } as React.CSSProperties}
              >
                <div className="world-game__backdrop world-game__backdrop--v2" role="img" aria-label={`Paisagem ilustrada da ${selectedBiome.name}`}>
                  <img src={integratedScenes[selectedBiome.id].image} alt="" draggable={false} />
                </div>
                <div className="world-game__grade" />
                <AmbientCanvas color={success ? 0xffe590 : 0xffdc6a} />
                <AmbientCanvas color={success ? 0xffe590 : 0xffdc6a} layer="front" />
                {sceneTap && <span key={sceneTap.key} className="scene-touch" style={{ left: `${sceneTap.x}%`, top: `${sceneTap.y}%` }} aria-hidden="true"><i /><i /><i /></span>}
                <IntegratedAnimalLayers biome={selectedBiome} answer={actorsAnswer} hoveredId={hoveredAnimal} />
                <IntegratedForestHotspots biome={selectedBiome} answer={actorsAnswer} onChoose={onChoose} onHover={setHoveredAnimal} />
              </div>
            </>
          ) : (
            <>
              <div className="world-game__backdrop" role="img" aria-label={`Paisagem ilustrada da ${selectedBiome.name}`}>
                <>
                  <img src={selectedBiome.image} alt="" draggable={false} />
                  <img src={selectedBiome.image} alt="" draggable={false} />
                </>
              </div>
              <div className="world-game__grade" />
              <SceneDecor biomeId={selectedBiome.id} />
              <AmbientCanvas color={success ? 0xffe590 : 0xffdc6a} />
              <AmbientCanvas color={success ? 0xffe590 : 0xffdc6a} layer="front" />
              {sceneTap && <span key={sceneTap.key} className="scene-touch" style={{ left: `${sceneTap.x}%`, top: `${sceneTap.y}%` }} aria-hidden="true"><i /><i /><i /></span>}
              <ForestActors species={selectedBiome.species} answer={actorsAnswer} biomeId={selectedBiome.id} onChoose={onChoose} />
            </>
          )}
        </div>
      </div>
      {(!USE_SCENE_V2 || !panEdges.start || !panEdges.end) && (
        <nav className={`scene-pan ${USE_SCENE_V2 ? "scene-pan--v2" : ""}`} aria-label="Navegar pelo cenário">
          <button type="button" className="scene-pan__button scene-pan__button--left" onClick={() => panScene(-1)} disabled={panEdges.start} aria-label="Explorar a parte anterior do cenário">←</button>
          <span className="scene-pan__hint">Arraste para explorar</span>
          <button type="button" className="scene-pan__button scene-pan__button--right" onClick={() => panScene(1)} disabled={panEdges.end} aria-label="Explorar a próxima parte do cenário">→</button>
        </nav>
      )}
    </>
  );

  if (screen === "map") {
    return (
      <main className="journey-shell">
        <header className="topbar">
          <a className="brand" href="#inicio" aria-label="Início">
            <span className="brand__mark" aria-hidden="true"><i /><i /><i /></span>
            <span>Cadeia Alimentar</span>
          </a>
          <span className="map-version">Uma aventura pelos biomas do Brasil</span>
        </header>

        <section id="inicio" className="hero-map">
          <AmbientCanvas />
          <div className="hero-map__copy">
            <span className="kicker"><span>Expedição</span> • Brasil</span>
            <h1>Cadeia alimentar dos<br /><em>biomas brasileiros</em></h1>
            <p>A floresta está viva. Encontre plantas e animais e descubra como a energia viaja entre eles.</p>
            <button type="button" className="hero-play" onClick={() => openMission(biomes[0])}>
              Começar aventura <span aria-hidden="true">▶</span>
            </button>
            <div className="progress-summary">
              <span className="progress-summary__number">{exploredBiomes}<small>/5</small></span>
              <span>biomas<br />explorados</span>
              <div className="progress-line"><i style={{ width: `${exploredBiomes * 20}%` }} /></div>
            </div>
          </div>
          <div className="hero-map__leaf hero-map__leaf--one" aria-hidden="true" />
          <div className="hero-map__leaf hero-map__leaf--two" aria-hidden="true" />
        </section>

        <section className="expedition" aria-labelledby="expedition-title">
          <div className="section-heading">
            <div><span className="section-number">01</span><p>Rota da expedição</p><h2 id="expedition-title">Escolha um bioma</h2></div>
            <p className="section-intro">Encontre várias cadeias na mesma partida. A primeira descoberta abre o próximo destino.</p>
          </div>
          <div className="biome-grid">
            {biomes.map((biome) => {
              const isLocked = biome.level > unlocked;
              const stars = completed[biome.id] ?? 0;
              return (
                <button
                  className={`biome-card ${isLocked ? "biome-card--locked" : ""}`}
                  key={biome.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() => openMission(biome)}
                  style={{ "--accent": biome.accent, "--deep": biome.deep } as React.CSSProperties}
                  aria-label={isLocked ? `${biome.name}, nível ${biome.level}, bloqueado` : `Jogar ${biome.name}, nível ${biome.level}`}
                >
                  <img
                    src={USE_SCENE_V2 ? integratedScenes[biome.id].preview : biome.image}
                    alt=""
                    loading={biome.level <= 2 ? "eager" : "lazy"}
                    style={USE_SCENE_V2 ? { viewTransitionName: `scene-${biome.id}` } as React.CSSProperties : undefined}
                  />
                  <span className="biome-card__shade" />
                  <span className="biome-card__topline"><span>Nível {biome.level}</span>{isLocked ? <span className="lock" aria-hidden="true">●</span> : <Stars count={stars} compact />}</span>
                  <span className="biome-card__copy"><small>{biome.region}</small><strong>{biome.name}</strong><span>{biome.eyebrow}</span><b>6 seres • {biome.chains.length} cadeias</b></span>
                  <span className="biome-card__action" aria-hidden="true">{isLocked ? "Bloqueado" : stars ? "Jogar novamente ↗" : "Explorar ↗"}</span>
                </button>
              );
            })}
          </div>
        </section>
        <footer className="game-footer"><span>Uma jornada pelos ecossistemas do Brasil</span><span>Protótipo jogável • conteúdo em evolução</span></footer>
      </main>
    );
  }

  if (screen === "success") {
    const nextBiome = biomes[selectedBiome.level];
    return (
      <main className={`world-game world-game--success biome-${selectedBiome.id}`} style={{ "--accent": selectedBiome.accent, "--deep": selectedBiome.deep } as React.CSSProperties} onPointerMove={moveWorld} onPointerLeave={restWorld}>
        {panorama([], undefined, true)}
        <button type="button" className="game-back" onClick={backToMap} aria-label="Voltar ao mapa">← <span>Mapa</span></button>
        <div className="celebration-stars" aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={index}>✦</i>)}</div>
        <section className="victory-panel">
          <span className="victory-panel__eyebrow">{selectedBiome.chains.length} cadeias descobertas!</span>
          <Stars count={completed[selectedBiome.id] ?? 0} />
          <h1>A floresta<br /><em>ganhou vida!</em></h1>
          <p>{selectedBiome.fact}</p>
          <div className="victory-actions">
            <button type="button" className="wood-button wood-button--light" onClick={() => openMission(selectedBiome)}>Explorar novamente</button>
            {nextBiome ? (
              <button type="button" className="wood-button" onClick={() => openMission(nextBiome)}>Próximo bioma <span>→</span></button>
            ) : (
              <button type="button" className="wood-button" onClick={backToMap}>Ver jornada <span>→</span></button>
            )}
          </div>
        </section>
      </main>
    );
  }

  const producerNames = selectedBiome.species
    .filter((species) => species.role === "Produtor")
    .map((species) => species.name)
    .join(" ou ");
  const guideText = feedback === "wrong"
    ? "Essa relação não fecha. Comece por uma planta e observe quem pode se alimentar de quem."
    : feedback === "hint"
      ? `A energia começa em ${producerNames}. Depois, escolha um herbívoro e um predador.`
      : feedback === "correct"
        ? allChainsFound
          ? "Excelente! Você encontrou todas as cadeias deste bioma."
          : "Boa! Cadeia nova descoberta. Agora monte outra usando os seis seres vivos."
        : feedback === "repeat"
          ? "Essa cadeia já foi encontrada. Tente uma relação diferente."
          : `Há ${selectedBiome.chains.length} cadeias escondidas neste cenário. Quantas você consegue descobrir?`;

  return (
    <main className={`world-game biome-${selectedBiome.id} ${feedback === "wrong" ? "world-game--wrong" : ""} ${feedback === "correct" ? "world-game--correct" : ""}`} style={{ "--accent": selectedBiome.accent, "--deep": selectedBiome.deep } as React.CSSProperties} onPointerMove={moveWorld} onPointerLeave={restWorld}>
      {panorama(answer, chooseSpecies)}

      <header className="game-hud">
        <button type="button" className="game-back" onClick={backToMap} aria-label="Voltar ao mapa">← <span>Mapa</span></button>
        <div className="biome-plaque"><small>Nível {selectedBiome.level} • 6 seres no cenário</small><strong>{selectedBiome.name}</strong></div>
        <div className="mission-progress" aria-label={`${biomeDiscoveries.length} de ${selectedBiome.chains.length} cadeias descobertas`}><span>{biomeDiscoveries.length}</span><i /><span>{selectedBiome.chains.length}</span></div>
      </header>

      <aside className={`forest-guide forest-guide--${feedback}`} role="status">
        <div className="forest-guide__mascot" aria-hidden="true"><span>✦</span><i /><i /></div>
        <div><small>Sua missão</small><strong>{guideText}</strong></div>
      </aside>

      <section className="energy-path" aria-label="Ordem da cadeia alimentar">
        <div className="energy-path__header">
          <span className="energy-path__title">Monte uma cadeia</span>
          <span className="chain-discoveries" aria-label="Progresso das descobertas">
            {selectedBiome.chains.map((chain) => {
              const found = biomeDiscoveries.includes(chainKey(chain));
              return <i className={found ? "chain-dot chain-dot--found" : "chain-dot"} key={chainKey(chain)} aria-hidden="true">✦</i>;
            })}
            <strong>{biomeDiscoveries.length}/{selectedBiome.chains.length}</strong>
          </span>
        </div>
        <div className="energy-path__slots">
          {[0, 1, 2].map((slot) => {
            const species = selectedBiome.species.find((item) => item.id === answer[slot]);
            return (
              <div className={`seed-slot ${species ? "seed-slot--filled" : ""}`} key={slot}>
                {species ? (
                  <button type="button" onClick={() => removeSpecies(species.id)} aria-label={`Retirar ${species.name}`}>
                    <span><SpeciesArtwork species={species} /></span><strong>{species.name}</strong><i>×</i>
                  </button>
                ) : (
                  <><span>{slot + 1}</span><small>{slot === 0 ? "começa" : "depois"}</small></>
                )}
                {slot < 2 && <b aria-hidden="true">➜</b>}
              </div>
            );
          })}
        </div>
      </section>

      <div className="game-actions">
        <button
          type="button"
          className="round-action"
          onClick={() => setFeedback("hint")}
          disabled={feedback === "correct" || feedback === "repeat"}
          aria-label="Mostrar dica"
        >?</button>
        {feedback === "correct" || feedback === "repeat" ? (
          <button type="button" className="wood-button" onClick={continueMission}>
            {allChainsFound ? "Concluir bioma" : "Montar outra"} <span>→</span>
          </button>
        ) : (
          <button type="button" className="wood-button" disabled={answer.length < 3} onClick={checkAnswer}>Conferir <span>→</span></button>
        )}
      </div>
      <p className="game-footnote">Os seis seres ficam no cenário • combine planta, herbívoro e predador</p>
    </main>
  );
}
