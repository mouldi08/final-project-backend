require("dotenv").config();
var express = require('express');
var router = express.Router();

/* GET home page (optional, mainly for testing that the server is up). */
router.get('/', function(req, res, next) {
  res.render('index', { title: 'Express' });
});

module.exports = router;