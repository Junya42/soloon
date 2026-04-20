import { PlayAudio } from "../game/PlayAudio";
import { handleRedirect } from "../scene/utils/utils";

interface Props {
  onStart: () => void;
}

export function StartScreen({ onStart }: Props) {
  return (
    <div className="absolute z-10 text-white h-full w-full flex flex-col items-center justify-center gap-4">
      <div className="flex flex-col items-center relative">
        <div className="absolute -top-4 h-4 w-full flex items-center justify-center  transition-colors group">
          <svg
            viewBox="0 0 500 150"
            className="w-[500px] h-[150px] overflow-visible"
          >
            <path id="curve" d="M50,150 Q250,50 450,150" fill="transparent" />
            <text width="500">
              <textPath
                onClick={() => handleRedirect("https://tntx.ai")}
                href="#curve"
                startOffset="50%"
                textAnchor="middle"
                className="font-bronco cursor-pointer text-3xl fill-white opacity-50 hover:fill-yellow-400 hover:opacity-100 transition-all duration-300"
              >
                TNTX PRESENT
              </textPath>
            </text>
          </svg>
        </div>
        <div className="relative h-32 w-full flex items-center justify-center pointer-events-none transition-colors group">
          <svg
            viewBox="0 0 500 150"
            className="w-[500px] h-[150px] overflow-visible"
          >
            <path id="curve" d="M50,150 Q250,50 450,150" fill="transparent" />
            <text width="500">
              <textPath
                href="#curve"
                startOffset="50%"
                textAnchor="middle"
                className="font-bronco text-8xl fill-white"
              >
                OUTLAW
              </textPath>
            </text>
          </svg>
        </div>

        <div className="absolute bottom-0 font-bronco text-4xl pointer-events-none bg-gradient-to-r from-[#9945FF] to-[#14F195] bg-clip-text text-transparent">
          - SOLOON -
        </div>
      </div>

      <button
        onClick={() => {
          PlayAudio.getInstance().ui();
          PlayAudio.getInstance().music();
          onStart();
        }}
        className="bg-[#987C60] hover:bg-[#7a644d] cursor-pointer font-bronco text-2xl pointer-events-auto hover:text-yellow-400 transition-colors !px-6 !py-2 rounded-lg"
      >
        START MATCH
      </button>
    </div>
  );
}
