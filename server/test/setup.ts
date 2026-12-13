import 'reflect-metadata';
import { Logger } from '@nestjs/common';

// Keep Nest's log lines (maps loaded, saving errors the tests provoke) out of the test output.
Logger.overrideLogger(false);
