#!/bin/bash
cd "/e/Documents/Programming/StoryLiner"
npm run test -- --run --reporter=verbose 2>&1 | head -100
