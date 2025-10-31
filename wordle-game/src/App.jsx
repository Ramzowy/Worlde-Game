import { use, useEffect, useState } from "react";
import reactLogo from "./assets/react.svg";
import viteLogo from "/vite.svg";
import "./App.css";

function App() {
  const cols = 5;
  const rows = 5;

  const [gameBoard, setGameBoard] = useState(Array(cols * rows).fill(""));
  const [currentRow, setCurrentRow] = useState(0);
  const [currentCol, setCurrentCol] = useState(0);
  const [targetWord, setTargetWord] = useState("");
  const [animatedIndex, setAnimatedIndex] = useState(-1);
  const [shakeRow, setShakeRow] = useState(-1);
  const [message, setMessage] = useState("");
  const [submittedRows, setSubmittedRows] = useState([]); // Track which rows have been submitted
  const [letterStates, setLetterStates] = useState([]); // Track letter colors: 'correct', 'present', 'absent'

  // API service for word fetching and validation

  const wordApiService = {
    baseURL: "https://api.dictionaryapi.dev/api/v2/entries/en",
    randomWordURL: `https://random-word-api.herokuapp.com/word?length=${cols}`,

    async getDailyTargetWord() {
      try {
        // Fetch random 5-letter word from API
        const response = await fetch(this.randomWordURL);

        if (!response.ok) {
          throw new Error(`Random word API error: ${response.status}`);
        }

        const words = await response.json();
        const randomWord = words[0].toUpperCase();

        return randomWord;
      } catch (error) {
        console.error("Error getting daily word from API:", error);
        console.log("Failed to get word from API");
        return null;
      }
    },

    async validateWord(word) {
      if (!word && typeof word !== "string") {
        return { isValid: false, error: "Invalid word format" };
      }

      if (!/^[a-zA-Z]{5}$/.test(word)) {
        return { isValid: false, error: "Word must be 5 letters" };
      }

      try {
        const response = await fetch(`${this.baseURL}/${word.toLowerCase()}`);

        if (response.status === 400 || response.status === 404) {
          console.log("Not a valid word");
          return { isValid: false };
        }

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        await response.json(); // Word exists if we get here
        return { isValid: true, error: "Failed to validate word" };
      } catch (error) {
        console.error("Error validating word:", error);
        return { isValid: false, error: "Failed to validate word" };
      }
    },
  };

  // letter matching logic
  const evaluateGuess = (guess, target) => {
    const result = Array(cols).fill("absent");
    const targetLetters = target.split("");
    const guessLetters = guess.split("");

    // First pass: Mark correct letters (right letter, right position)
    for (let i = 0; i < cols; i++) {
      if (guessLetters[i] === targetLetters[i]) {
        result[i] = "correct";
        targetLetters[i] = null; // Mark as used
      }
    }

    // Second pass: Mark present letters (right letter, wrong position)
    for (let i = 0; i < cols; i++) {
      if (result[i] !== "correct") {
        const foundIndex = targetLetters.indexOf(guessLetters[i]);
        if (foundIndex !== -1) {
          result[i] = "present";
          targetLetters[foundIndex] = null; // Mark as used
        }
      }
    }

    return result;
  };

  // Function to validate the current row
  const validateCurrentRow = () => {
    const rowStart = currentRow * cols;
    const currentWord = gameBoard.slice(rowStart, rowStart + cols).join("");

    // check if word is exactly 5 letters
    if (currentWord.length !== cols) {
      setMessage("Word must be 5 letters");
      setShakeRow(currentRow);
      setTimeout(() => setShakeRow(-1), 500); // Remove shake after animation
      return false;
    }
    return true;
  };

  // Function to handle Enter key with validation
  const handleEnter = () => {
    if (!validateCurrentRow()) return;

    const rowStart = currentRow * cols;
    const currentWord = gameBoard.slice(rowStart, rowStart + cols).join("");
    const evaluation = evaluateGuess(currentWord, targetWord);

    // update letter states for this row
    const newLetterStates = { ...letterStates };
    for (let i = 0; i < cols; i++) {
      const cellIndex = rowStart + i;
      newLetterStates[cellIndex] = evaluation[i];
    }

    setLetterStates((prev) => ({ ...prev, ...newLetterStates }));

    // Mark this row as submitted
    setSubmittedRows((prev) => [...prev, currentRow]);

    // Check if word exists in our dictionary
    const validation = wordApiService.validateWord(currentWord);
    if (!validation.isValid) {
      setMessage("Not in word list!");
      setShakeRow(currentRow);
      setTimeout(() => setShakeRow(-1), 500);

      // Move to the next row if available
      if (currentRow < rows - 1) {
        setCurrentRow(currentRow + 1);
        setCurrentCol(0);
      }
    }

    // Check if the guess is correct
    if (currentWord === targetWord) {
      setMessage("Correct! You Won!");
      setShakeRow(currentRow);
      setTimeout(() => setShakeRow(-1), 500);
    }
  };

  // Helper function to get cell background color based on letter state
  const getCellColor = (index) => {
    if (!submittedRows.includes(Math.floor(index / cols))) {
      return "bg-transparent";
    }

    const state = letterStates[index];

    switch (state) {
      case "correct":
        return "bg-green-600";
      case "present":
        return "bg-yellow-400";
      case "absent":
        return "bg-red-600";
      default:
        return "bg-transparent";
    }
  };

  function handleRestart() {
    // Reset game board to empty
    setGameBoard(Array(cols * rows).fill(""));

    // Reset current position to top-left
    setCurrentRow(0);
    setCurrentCol(0);

    // Reset animations and messages
    setAnimatedIndex(-1);
    setShakeRow(-1);
    setMessage("");

    // Clear submitted rows and letter states
    setSubmittedRows([]);
    setLetterStates([]);

    // Fetch a new target word
    async function fetchNewWord() {
      const word = await wordApiService.getDailyTargetWord();
      console.log("New fetched word:", word);
      if (word) {
        setTargetWord(word);
      }
    }
    fetchNewWord();
  }

  useEffect(() => {
    const handleKeyDown = (event) => {
      const key = event.key.toUpperCase();

      // Handle letter keys (A-Z)
      if (/^[A-Z]$/.test(key)) {
        // Only allow if we haven't reached the end of the row
        if (currentCol < cols && !submittedRows.includes(currentRow)) {
          const index = currentRow * cols + currentCol;
          const newBoard = [...gameBoard];
          newBoard[index] = key;
          setGameBoard(newBoard);

          // Trigger animation for this cell
          setAnimatedIndex(index);
          setTimeout(() => setAnimatedIndex(-1), 300); // Reset after animation

          // Move to the next column, but don't go beyond the row
          if (currentCol < cols - 1) {
            setCurrentCol(currentCol + 1);
          }
        }
      }

      // Handle Backspace
      if (key === "BACKSPACE" && !submittedRows.includes(currentRow)) {
        const rowStart = currentRow * cols;
        const rowEnd = rowStart + cols;

        const currentRowCells = gameBoard.slice(rowStart, rowEnd);
        const lastFilledIndex = currentRowCells.lastIndexOf("");

        // If the row is completely full, delete the last letter first
        if (lastFilledIndex === -1 && currentCol === cols - 1) {
          const newBoard = [...gameBoard];
          newBoard[rowEnd - 1] = "";
          setGameBoard(newBoard);
          return;
        }

        // Normal backspace behavior
        if (currentCol > 0) {
          const index = currentRow * cols + (currentCol - 1);
          const newBoard = [...gameBoard];
          newBoard[index] = "";
          setGameBoard(newBoard);
          setCurrentCol(currentCol - 1);
        }
      }

      // Handle Enter
      if (key === "ENTER") {
        event.preventDefault(); // Prevent form submission or other default behavior
        handleEnter();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [gameBoard, currentRow, currentCol, submittedRows]);

  useEffect(() => {
    const savedGameState = localStorage.getItem("wordleGameState");
    const savedTargetWord = localStorage.getItem("wordleTargetWord");

    // Only fetch new word if no saved game exists
    if (!savedGameState || !savedTargetWord) {
      async function fetchWord() {
        const word = await wordApiService.getDailyTargetWord();
        console.log("Fetched word:", word);
        if (word) {
          setTargetWord(word);
        }
      }
      fetchWord();
    }
  }, []);

  // Save game state to localStorage whenever relevant state changes
  useEffect(() => {
    if (targetWord) {
      const gameState = {
        gameBoard,
        currentRow,
        currentCol,
        submittedRows,
        letterStates,
      };

      localStorage.setItem("wordleGameState", JSON.stringify(gameState));
      localStorage.setItem("wordleTargetWord", targetWord);
    }
  }, [
    gameBoard,
    currentRow,
    currentCol,
    submittedRows,
    letterStates,
    targetWord,
  ]);

  // Load game state from localStorage on component mount

  useEffect(() => {
    const savedGameState = localStorage.getItem("wordleGameState");
    const savedTargetWord = localStorage.getItem("wordleTargetWord");

    if (savedGameState && savedTargetWord) {
      const parsedState = JSON.parse(savedGameState);

      // Restore all game state from localStorage
      setGameBoard(parsedState.gameBoard);
      setCurrentRow(parsedState.currentRow);
      setCurrentCol(parsedState.currentCol);
      setTargetWord(savedTargetWord);
      setSubmittedRows(parsedState.submittedRows);
      setLetterStates(parsedState.letterStates);
    } else {
      // No saved game found, fetch new word and initialize
      async function fetchWord() {
        const word = await wordApiService.getDailyTargetWord();
        if (word) {
          setTargetWord(word);
          // Save the initial target word
          localStorage.setItem("wordleTargetWord", word);
        }
      }
      fetchWord();
    }

    console.log("Loaded target word:", savedTargetWord);
  }, []);

  return (
    <>
      <div className="grid grid-cols-5 gap-4 -translate-y-30">
        {Array.from({ length: cols * rows }).map((_, index) => (
          <div
            key={index}
            className={`
              w-14 h-14 
              border-2 
              flex items-center justify-center 
              text-white text-2xl font-bold
              transition-all duration-150 
              ${getCellColor(index)}
              ${
                index === currentRow * cols + currentCol &&
                !submittedRows.includes(currentRow)
                  ? "border-yellow-400 bg-genoa-600"
                  : ""
              }
              ${animatedIndex === index ? "letter-animation" : ""}
              ${shakeRow === Math.floor(index / cols) ? "shake-animation" : ""}
            `}
          >
            {gameBoard[index]}
          </div>
        ))}
      </div>
      <div className="flex justify-center">
        <button
          className="
            px-4
            py-4
            -translate-y-20
             bg-transparent 
            text-white 
            font-bold 
            text-md 
            text-centered
            rounded-md
            border-2 
            border-white-300
            transition-all 
            duration-200 
            ease-in-out
            transform 
            hover:scale-105 
            active:scale-95
            shadow-lg
            hover:shadow-xl
            focus:outline-none 
            focus:border-yellow-400 
            focus:ring-opacity-50
          "
          onClick={handleRestart}
        >
          Restart Game
        </button>
      </div>
    </>
  );
}

export default App;
