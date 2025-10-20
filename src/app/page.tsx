"use client";
import Image from "next/image";
import { useState, useEffect } from "react";

type SearchResult = {
  id: number
  title: string;
  url: string;
  snippet: string;
  score: number;
};

export default function Home() {

  let [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  let [isFocused, setIsFocused] = useState(false);
  let [isHovered, setIsHovered] = useState(false);
  let [isLoading, setIsLoading] = useState(false);
  let [searchQuery, setSearchQuery] = useState("");
  let [hasSearched, setHasSearched] = useState(false);

  async function search(query: { search: string }) {
    const response = await fetch('http://localhost:3000/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(query)
    });
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    return await response.json();
  }

  function navigate(url: string) {
    window.open(url, '_blank');
  }

  function getDomain(url: string) {
    try {
      const domain = new URL(url).hostname;
      return domain.replace('www.', '');
    } catch {
      return url;
    }
  }

  function truncateSnippet(text: string, maxLength: number = 160) {
    if (!text) return "";
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  }

  async function handleSearch(query: string) {
    if (!query.trim()) return;
    
    setIsLoading(true);
    setHasSearched(true);
    setSearchQuery(query);
    
    try {
      const results = await search({ search: query });
      let sortedResults = [...results].sort((a: SearchResult, b: SearchResult) => b.score - a.score);
      setSearchResults(sortedResults);
    } catch (error) {
      console.error('Error fetching search results:', error);
    } finally {
      setIsLoading(false);
    }
  }

  function searchBar() {
    return (
      <div className={`flex flex-row items-center justify-left space-x-3 w-full max-w-2xl rounded-full p-1 transition-all duration-300 overflow-hidden ${
        isFocused ? 'border-2 border-rose-500 shadow-xl shadow-rose-500/20' : 'border-2 border-transparent'
      } ${
        isHovered ? 'shadow-lg bg-neutral-700' : 'bg-neutral-750'
      }`} 
      onMouseEnter={() => setIsHovered(true)} 
      onMouseLeave={() => setIsHovered(false)}
      style={{ backgroundColor: isHovered ? '#404040' : '#3a3a3a' }}>
        <div className="pl-4">
          <Image src="/search_icon.svg" alt="Search Icon" width={20} height={20} className="opacity-60" />
        </div>
        <input 
          type="text" 
          placeholder="Search the web..." 
          className={`text-rose-100 placeholder-neutral-500 p-3 rounded-full w-full focus:outline-none transition-colors duration-200 ${
            isHovered ? 'bg-neutral-700' : 'bg-neutral-750'
          }`}
          style={{ backgroundColor: isHovered ? '#404040' : '#3a3a3a' }}
          defaultValue={searchQuery}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onKeyDown={async (e) => {
            if (e.key === 'Enter') {
              await handleSearch(e.currentTarget.value);
            }
          }}
        />
        {isLoading && (
          <div className="pr-4">
            <div className="animate-spin rounded-full h-5 w-5 border-2 border-rose-500 border-t-transparent"></div>
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      {!hasSearched ? (
        <div className="flex flex-col bg-gradient-to-b from-neutral-900 via-neutral-850 to-neutral-800 items-center justify-between w-screen h-screen overflow-hidden"> 
          {/* Top informatics bar, holds settings, account, and an about */}
          <div className="flex flex-row justify-between w-full px-6 py-4 text-rose-500">
            <div className="flex flex-row">
              <a href="/about" className="hover:text-rose-400 transition-colors duration-200 text-sm font-medium">About</a>
            </div>
            <div className="flex flex-row space-x-6 items-center">
              <a href="https://mail.google.com/" className="hover:text-rose-400 transition-colors duration-200 text-sm font-medium">Gmail</a>
              <a href="https://calendar.google.com/" className="hover:text-rose-400 transition-colors duration-200 text-sm font-medium">Calendar</a>
              <img 
                src="/account_icon.svg" 
                alt="Account" 
                width={36} 
                height={36} 
                className="p-1 rounded-full bg-neutral-800 hover:cursor-pointer hover:bg-neutral-700 transition-all duration-200 hover:scale-110 border border-neutral-700" 
                onClick={() => navigate('/account')}
              />
            </div>
          </div>
          
          {/* Middle main body, has the title, the search bar, etc */}
          <div className="flex flex-col w-full items-center justify-center space-y-8 -mt-20">
            <div className="animate-fade-in">
              <h1 className="text-center text-8xl text-transparent bg-clip-text bg-gradient-to-r from-rose-500 via-rose-600 to-red-600 font-bold tracking-tight mb-2">
                Querry-Berry
              </h1>
              {/* <p className="text-center text-neutral-400 text-sm mt-4">Your intelligent search companion</p> */}
            </div>
            <div className="w-full px-4 flex justify-center animate-slide-up">
              {searchBar()}
            </div>
            
            {/* Feature pills */}
            {/* <div className="flex flex-wrap gap-3 justify-center mt-8 px-4 opacity-70">
              <div className="px-4 py-2 bg-neutral-800 rounded-full text-rose-400 text-xs border border-neutral-700 hover:border-rose-500 transition-colors duration-200 cursor-pointer">
                 Lightning Fast
              </div>
              <div className="px-4 py-2 bg-neutral-800 rounded-full text-rose-400 text-xs border border-neutral-700 hover:border-rose-500 transition-colors duration-200 cursor-pointer">
                 BM25 Algorithm
              </div>
              <div className="px-4 py-2 bg-neutral-800 rounded-full text-rose-400 text-xs border border-neutral-700 hover:border-rose-500 transition-colors duration-200 cursor-pointer">
                 Smart Search
              </div>
            </div> */}
          </div>
          
          <div className="h-20"></div>
        </div>
      ) : (
        <>
          {/* The top bar showing name, search bar, calendar, gmail, account*/}
          <div className="flex flex-col bg-gradient-to-b from-[#1a1a1a] to-[#0f0f0f] min-h-screen w-screen"> 
            <div className="sticky top-0 z-10 bg-[#1a1a1a]/98 backdrop-blur-sm border-b border-neutral-800/50">
              <div className="flex flex-row justify-between w-full px-6 py-3 max-w-[1400px] mx-auto">
                <div className="flex flex-row space-x-4 items-center">
                  <a href="/" className="hover:text-rose-400 transition-colors duration-200 font-bold text-2xl text-rose-500 whitespace-nowrap mr-8">
                    Querry-Berry
                  </a>
                  <div className="w-[35vw]">
                    {searchBar()}
                  </div>
                </div>
                <div className="flex space-x-6 items-center">
                  <a href="https://mail.google.com/" className="hover:text-rose-400 transition-colors duration-200 text-sm font-medium text-rose-500">Gmail</a>
                  <a href="https://calendar.google.com/" className="hover:text-rose-400 transition-colors duration-200 text-sm font-medium text-rose-500">Calendar</a>
                  <img 
                    src="/account_icon.svg" 
                    alt="Account" 
                    width={36} 
                    height={36} 
                    className="p-1 rounded-full bg-neutral-800 hover:cursor-pointer hover:bg-neutral-700 transition-all duration-200 hover:scale-110 border border-neutral-700" 
                    onClick={() => navigate('/account')}
                  />
                </div>
              </div>
            </div>

            {/* Results section - Google-style left-aligned layout */}
            <div className="w-full">
              <div className="max-w-[1400px] mx-auto px-6">
                <div className="max-w-[652px] pt-5 pb-8">
                  {/* Results count and loading state */}
                  <div className="mb-6">
                    {isLoading ? (
                      <div className="flex items-center space-x-3">
                        <div className="animate-pulse flex space-x-2">
                          <div className="h-3 w-3 bg-rose-500 rounded-full animate-bounce"></div>
                          <div className="h-3 w-3 bg-rose-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                          <div className="h-3 w-3 bg-rose-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        </div>
                        <span className="text-neutral-500 text-sm">Searching...</span>
                      </div>
                    ) : (
                      <p className="text-neutral-500 text-sm">
                        About {searchResults.length} results for <span className="text-rose-400">"{searchQuery}"</span>
                      </p>
                    )}
                  </div>

                  {/* Loading skeleton */}
                  {isLoading && (
                    <div className="space-y-8 animate-pulse">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="pb-3">
                          <div className="h-3 bg-neutral-800 rounded w-1/4 mb-2"></div>
                          <div className="h-5 bg-neutral-800 rounded w-3/4 mb-2"></div>
                          <div className="h-3 bg-neutral-800 rounded w-full mb-1"></div>
                          <div className="h-3 bg-neutral-800 rounded w-5/6"></div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Actual results - Google-style continuous list */}
                  {!isLoading && searchResults.length > 0 && (
                    <div className="space-y-8">
                      {searchResults.map((result: SearchResult, index) => (
                        <div 
                          key={result.id} 
                          className="group cursor-pointer animate-fade-in-up pb-3"
                          style={{ animationDelay: `${index * 50}ms` }}
                          onClick={() => navigate(result.url)}
                        >
                          {/* URL breadcrumb */}
                          <div className="flex items-center space-x-2 mb-1">
                            <div className="w-6 h-6 bg-neutral-800 rounded-full flex items-center justify-center text-xs">
                              🌐
                            </div>
                            <div className="flex flex-col">
                              <span className="text-sm text-neutral-400 group-hover:text-neutral-300 transition-colors duration-200">
                                {getDomain(result.url)}
                              </span>
                            </div>
                          </div>
                          
                          {/* Title */}
                          <h2 className="text-xl text-rose-400 group-hover:text-rose-300 transition-colors duration-200 mb-1 line-clamp-1">
                            {result.title || "Untitled"}
                          </h2>
                          
                          {/* Snippet */}
                          <p className="text-sm text-neutral-400 leading-relaxed line-clamp-2">
                            {truncateSnippet(result.snippet)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* No results state */}
                  {!isLoading && searchResults.length === 0 && hasSearched && (
                    <div className="text-center py-20">
                      <div className="text-6xl mb-4">🔍</div>
                      <h3 className="text-2xl text-rose-400 font-medium mb-2">No results found</h3>
                      <p className="text-neutral-400">Try different keywords or check your spelling</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>    
        </>
      )}
    </>
  );
}
